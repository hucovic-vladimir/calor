import { normalize } from "../src/foods/search.ts";
import type { SourceFood } from "./sources.ts";

type Nutrient = "kcal" | "protein" | "carbs" | "fat";
type Column = "portion" | "per100";

export type Row = {
  /** The heading it's under, in Czech. */
  section: string;
  name: string;
  /** From the same row, or null if it isn't given. */
  english: string | null;
  /** The average portion in grams. */
  amount: number;
  /** Per 100 g. Only used to check the calories. */
  kj: number;
  values: Record<Nutrient, Record<Column, number>>;
};

const FIRST_HEADING = "Promo";
const AFTER_TABLE = "Uvedené informace";
const DRINKS = "Nápoje";

const NUMBER = String.raw`\d+(?:,\d+)?`;
/**
 * The portion, kJ and kcal, each per 100 g and per portion, and the share of a day.
 * Then the same three for fat, saturated fat, carbs, sugars, protein and salt.
 */
const VALUES = new RegExp(String.raw`^\s*(\S.*?)\s+((?:${NUMBER}\s+){5}\d+%(?:\s+${NUMBER}\s+${NUMBER}\s+\d+%){6})(?=\s|$)`);

/** Reads the text of the table, made by `pdftotext -layout`. Fails if it isn't as expected, because that means the table has changed. */
export function readTable(text: string): { rows: Row[]; report: string[] } {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim() === FIRST_HEADING);
  const end = lines.findIndex((line) => line.trim().startsWith(AFTER_TABLE));
  if (start < 0 || end < start) throw new Error("Can't find where the table starts and ends");

  const rows: Row[] = [];
  const report: string[] = [];
  let heading = "";
  let used = true;
  for (const line of lines.slice(start, end)) {
    // "31 %" and "7%" are both in the table.
    const match = VALUES.exec(line.replaceAll(/(\d) %/g, "$1%"));
    if (!match) {
      const title = line.trim().split(/\s{3,}/)[0]!;
      if (!title) continue;
      if (/\d/.test(title)) report.push(`${title}: left out, no values in the table`);
      else {
        if (!used) report.push(`${heading}: nothing below this heading`);
        [heading, used] = [title, false];
      }
      continue;
    }
    used = true;
    const [name = "", english = ""] = match[1]!.split("/").map((part) => part.trim());
    const [amount, kj, , kcal100, kcal, , fat100, fat, , , , , carbs100, carbs, , , , , protein100, protein] = match[2]!
      .split(/\s+/)
      .map((value) => Number(value.replace(",", ".").replace("%", ""))) as number[];
    rows.push({
      section: heading.split("/")[0]!.trim(),
      name,
      english: english || null,
      amount: amount!,
      kj: kj!,
      values: {
        kcal: { per100: kcal100!, portion: kcal! },
        protein: { per100: protein100!, portion: protein! },
        carbs: { per100: carbs100!, portion: carbs! },
        fat: { per100: fat100!, portion: fat! },
      },
    });
  }
  return { rows, report };
}

const SIZE = /^(.+?),? \(?(mal[ýáé]|střední|velk[ýáé]|standard|grande|S|M|L|\d+ (?:ks|ml))\)?$/i;
const ENGLISH_SIZE = /(?:^| )(?:small|medium|large|bucket|(\d+ ml))$/i;

const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1);
const slugify = (name: string): string => normalize(name.replace(/['’]/g, "")).replaceAll(" ", "-");

/** The nutrients whose two columns can't both be right. */
const contradictions = ({ amount, values }: Row): Nutrient[] =>
  (Object.keys(values) as Nutrient[]).filter((nutrient) => {
    const { per100, portion } = values[nutrient];
    const expected = (per100 * amount) / 100;
    return Math.abs(portion - expected) > 0.5 + amount / 200 + 0.02 * expected;
  });

const energyGap = ({ values: { kcal, protein, carbs, fat } }: Row, column: Column): number =>
  Math.abs(4 * protein[column] + 4 * carbs[column] + 9 * fat[column] - kcal[column]) / Math.max(1, kcal[column]);

export type Names = {
  /** Clearer names for rows, by their name in the table: the food, and the size if it's one of several. */
  names?: Record<string, [name: string, size?: string]>;
  /** Other names people may search for, by id. */
  aliases?: Record<string, string[]>;
};

/** Makes foods from the rows, with sizes of the same food together, and lists what looked odd. */
export function makeFoods(rows: Row[], { names = {}, aliases = {} }: Names = {}): { foods: SourceFood[]; report: string[] } {
  const report: string[] = [];
  const groups = new Map<string, { row: Row; size: string | null }[]>();
  for (const row of rows) {
    const kcal = row.values.kcal.per100;
    if (Math.abs(row.kj / 4.184 - kcal) > Math.max(5, 0.05 * kcal)) {
      report.push(`${row.name}: ${kcal} kcal per 100 g, but ${row.kj} kJ is ${Math.round(row.kj / 4.184)} kcal`);
    }
    const sized = SIZE.exec(row.name);
    // Lemonades have it only in the English name.
    const volume = ENGLISH_SIZE.exec(row.english ?? "")?.[1];
    const [name, size = null] = names[row.name] ?? (sized ? [sized[1]!, sized[2]!] : [row.name, volume]);
    groups.set(name, [...(groups.get(name) ?? []), { row, size: size && (size.length > 1 ? capital(size) : size.toUpperCase()) }]);
  }

  const foods: SourceFood[] = [];
  function add(name: string, items: { row: Row; size: string | null }[]): void {
    const sorted = items.toSorted((a, b) => a.row.amount - b.row.amount);
    const { row } = sorted.at(-1)!;
    // The column with the bigger numbers is rounded less.
    let column: Column = row.amount >= 100 ? "portion" : "per100";
    const wrong = contradictions(row);
    if (wrong.length > 0) {
      column = energyGap(row, "portion") < energyGap(row, "per100") ? "portion" : "per100";
      report.push(`${name}: the columns contradict each other (${wrong.join(", ")}), used ${column}`);
    }
    const id = slugify(name);
    const english = items.flatMap((item) => item.row.english?.replace(ENGLISH_SIZE, "") || []);
    const words = [...new Set([...(aliases[id] ?? []), ...english])].filter((word) => normalize(word) !== normalize(name));
    const { kcal, protein, carbs, fat } = row.values;
    foods.push({
      id,
      name,
      ...(words.length > 0 && { aliases: words }),
      // The table has grams for everything, but the soft drinks are 300 and the coffees 50 to 280, which are volumes.
      unit: row.section === DRINKS && row.amount % 10 === 0 ? "ml" : "g",
      per: column === "portion" ? row.amount : 100,
      kcal: kcal[column],
      protein: protein[column],
      carbs: carbs[column],
      fat: fat[column],
      portions: sorted.map(({ row: { amount }, size }) => ({ ...(size && { name: size }), amount })),
    });
  }

  for (const [name, items] of groups) {
    const { amount, values } = items.reduce((a, b) => (b.row.amount > a.row.amount ? b : a)).row;
    // One food has the same values per 100 g in every size, so the calories of each have to fit.
    const alike = items.every(({ row, size }) => {
      const kcal = (values.kcal.portion * row.amount) / amount;
      return size && Math.abs(kcal - row.values.kcal.portion) <= Math.max(3, 0.03 * row.values.kcal.portion);
    });
    if (items.length === 1 || alike) add(name, items);
    else {
      report.push(`${name}: the sizes have different values, so each is a food of its own`);
      for (const { row } of items) add(row.name, [{ row, size: null }]);
    }
  }
  return { foods: foods.sort((a, b) => (a.id < b.id ? -1 : 1)), report };
}
