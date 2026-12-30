import { cleanText } from "../src/foods/clean.ts";
import { normalize } from "../src/foods/search.ts";
import type { SourceFood } from "./sources.ts";

/** A number as printed, and how far off its rounding can be. */
type Printed = { value: number; error: number };
type Column = "portion" | "per100";
type Nutrient = "kj" | "kcal" | "protein" | "carbs" | "fat";
type Values = Record<Nutrient, Record<Column, Printed>>;

export type Page = {
  /** The end of its address, such as "hovezi-burgery/big-mac". */
  slug: string;
  name: string;
  /** Sizes, buns or toppings. Without a choice, there's one without a label. */
  variants: { label: string | null; values: Values }[];
};

const ROWS: Record<string, Nutrient> = { tuky: "fat", sacharidy: "carbs", bilkoviny: "protein" };
const NUTRIENTS: Nutrient[] = ["kj", "kcal", "protein", "carbs", "fat"];

const textOf = (html: string): string => cleanText(html.replace(/<[^>]+>/g, " ")).replace(/\s*[®™]/g, "");
const all = (html: string, pattern: RegExp): string[] => Array.from(html.matchAll(pattern), (match) => match[1]!);

function readNumber(text: string): Printed | null {
  const digits = /^(\d+(?:[.,](\d+))?) ?(?:kJ|kcal|g)$/.exec(text);
  if (!digits) return null;
  return { value: Number(digits[1]!.replace(",", ".")), error: 0.5 * 10 ** -(digits[2]?.length ?? 0) };
}

/** Reads a product page of mcdonalds.cz. Fails if a table isn't as expected, because that means the page has changed. */
export function readPage(slug: string, html: string): Page {
  const name = textOf(all(html, /<h1[^>]*>(.*?)<\/h1>/gs)[0] ?? "");
  if (!name) throw new Error(`${slug}: no name found`);
  const tables = all(html, /<table[^>]*>(.*?)<\/table>/gs);
  const labels = all(all(html, /<select class="variantSelect">(.*?)<\/select>/gs)[0] ?? "", /<option[^>]*>(.*?)<\/option>/gs).map(textOf);
  if (tables.length > 1 && labels.length !== tables.length) throw new Error(`${slug}: ${tables.length} tables, ${labels.length} labels`);

  const variants = tables.map((table, index) => {
    const values: Partial<Values> = {};
    for (const row of all(table, /<tr[^>]*>(.*?)<\/tr>/gs)) {
      const [title = "", portion = "", per100 = ""] = all(row, /<td[^>]*>(.*?)<\/td>/gs).map(textOf);
      const nutrient = title === "Energie" ? (portion.endsWith("kJ") ? "kj" : "kcal") : ROWS[normalize(title)];
      if (!nutrient) continue;
      const [a, b] = [readNumber(portion), readNumber(per100)];
      if (!a || !b) throw new Error(`${slug}: can't read ${title}, "${portion}" and "${per100}"`);
      values[nutrient] = { portion: a, per100: b };
    }
    const missing = NUTRIENTS.filter((nutrient) => !values[nutrient]);
    if (missing.length > 0) throw new Error(`${slug}: no ${missing.join(", ")}`);
    return { label: labels[index] ?? null, values: values as Values };
  });
  return { slug, name, variants };
}

/**
 * The pages don't say what a portion weighs, but both columns together do:
 * 2135 kJ a portion and 993 kJ per 100 g make 215 g. Rounding leaves a range.
 */
function weightRange(values: Values): [min: number, max: number] {
  let [min, max] = [0, Infinity];
  for (const { portion, per100 } of [values.kj, values.kcal]) {
    min = Math.max(min, (100 * (portion.value - portion.error)) / (per100.value + per100.error));
    if (per100.value > per100.error) max = Math.min(max, (100 * (portion.value + portion.error)) / (per100.value - per100.error));
  }
  return [min, max];
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** A whole number if the range has one. */
function pickWeight([min, max]: [number, number]): number | null {
  if (min > max || max > min * 1.05) return null;
  const middle = (min + max) / 2;
  const whole = Math.round(middle);
  return whole >= min && whole <= max ? whole : round1(middle);
}

/** "0.4 l" is 400, and other labels are null. */
function readLitres(label: string | null): number | null {
  const litres = /^(\d+(?:[.,]\d+)?) ?l$/.exec(label ?? "");
  return litres ? Math.round(Number(litres[1]!.replace(",", ".")) * 1000) : null;
}

/** Drinks come "per 100 g", but some are measured in ml: then the volume on the label fits the values. Shakes are lighter. */
function measure({ label, values }: Page["variants"][number]): Pick<SourceFood, "unit"> & { amount: number | null } {
  const range = weightRange(values);
  const volume = readLitres(label);
  if (volume !== null && volume >= range[0] * 0.98 && volume <= range[1] * 1.03) return { unit: "ml", amount: volume };
  return { unit: "g", amount: pickWeight(range) };
}

const energyGap = (values: Values, column: Column): number => {
  const [kcal, protein, carbs, fat] = [values.kcal, values.protein, values.carbs, values.fat].map((item) => item[column].value);
  return Math.abs(4 * protein! + 4 * carbs! + 9 * fat! - kcal!) / Math.max(1, kcal!);
};

/** The nutrients whose two columns can't both be right. */
const contradictions = (values: Values, amount: number): Nutrient[] =>
  (["protein", "carbs", "fat"] as const).filter((nutrient) => {
    const { portion, per100 } = values[nutrient];
    const expected = (per100.value * amount) / 100;
    return Math.abs(portion.value - expected) > portion.error + (per100.error * amount) / 100 + 0.02 * expected;
  });

const isSize = (label: string | null): boolean => /^(malé|střední|velké|\d+ ?ks|\d+([.,]\d+)? ?l)$/i.test(label ?? "");
const tidySize = (label: string): string => label.replace(/^(\d+)ks$/, "$1 ks").replace(".", ",");
const slugify = (name: string): string => normalize(name.replace(/['’]/g, "")).replaceAll(" ", "-");

/** Makes foods from the pages, and lists everything that was left out or looked odd. */
export function readMenu(pages: Page[], aliases: Record<string, string[]> = {}): { foods: SourceFood[]; report: string[] } {
  const foods = new Map<string, SourceFood>();
  const report: string[] = [];

  function add(slug: string, name: string, variants: Page["variants"]): void {
    const measured = variants.map((variant) => ({ ...variant, ...measure(variant) }));
    const usable = measured.filter((item) => item.amount !== null).sort((a, b) => a.amount! - b.amount!);
    const largest = usable.at(-1);
    if (!largest || usable.length < measured.length) {
      report.push(`${slug}: ${name} left out, no weight can be worked out`);
      return;
    }
    const { values, unit, amount } = largest;
    // The column with the bigger numbers is rounded less.
    let column: Column = amount! >= 100 ? "portion" : "per100";
    const wrong = contradictions(values, amount!);
    if (wrong.length > 0) {
      column = energyGap(values, "portion") < energyGap(values, "per100") ? "portion" : "per100";
      report.push(`${slug}: ${name}, the columns contradict each other (${wrong.join(", ")}), used ${column}`);
    }
    const [kcal, protein, carbs, fat] = [values.kcal, values.protein, values.carbs, values.fat].map((item) => item[column].value);
    const id = slugify(name);
    const food: SourceFood = {
      id,
      name,
      ...(aliases[id] && { aliases: aliases[id] }),
      unit,
      per: column === "portion" ? amount! : 100,
      kcal: kcal!,
      protein: protein!,
      carbs: carbs!,
      fat: fat!,
      portions: usable.map((item) => ({ ...(variants.length > 1 && { name: tidySize(item.label!) }), amount: item.amount! })),
    };
    const known = foods.get(id);
    if (!known) foods.set(id, food);
    else if (JSON.stringify(known) !== JSON.stringify(food)) report.push(`${slug}: ${name} left out, there's already one with other values`);
  }

  for (const { slug, name, variants } of pages) {
    if (variants.length === 0) report.push(`${slug}: ${name} left out, no values on the page`);
    else if (variants.every(({ label }) => isSize(label))) add(slug, name, variants);
    else {
      for (const variant of variants) {
        const { label } = variant;
        if (label === null || label === name || /^klasická/i.test(label)) add(slug, name, [variant]);
        else if (!/žemle$/i.test(label)) add(slug, label, [variant]);
        else if (variants.some((other) => other !== variant && JSON.stringify(other.values) === JSON.stringify(variant.values))) {
          report.push(`${slug}: ${label} left out, the page repeats the values of another bun`);
        } else add(slug, `${name}, ${label.toLowerCase()}`, [variant]);
      }
    }
  }
  return { foods: [...foods.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), report };
}
