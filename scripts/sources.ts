import { isDay } from "../src/dates.ts";
import type { SourceFoods } from "../src/foods/food-file.ts";
import { MAX_KCAL, MAX_MACRO } from "../src/nutrition.ts";
import type { Portion, Unit } from "../src/types.ts";

/**
 * The format of `data/sources/<source>.json`, one file per source. It's meant
 * to be read and written by people as well as by scripts. README.md has an example.
 */
export type SourceFile = {
  /** The same as the file name. Used in saved log entries, so never change or reuse one. */
  source: string;
  /** Shown in the app as the credit, with a link. */
  name: string;
  url: string;
  /** When the values were read, YYYY-MM-DD. */
  retrieved: string;
  /** For plain foods such as an egg, not products. Search shows them first, in the order of the file. */
  basic?: true;
  /** The brand of all its foods. */
  brand?: string;
  /** Other names for the brand that people may search for. */
  aliases?: string[];
  foods: SourceFood[];
};

export type SourceFood = {
  /** Used in saved log entries, so never change or reuse one. */
  id: string;
  name: string;
  /** Other names that people may search for. */
  aliases?: string[];
  unit: Unit;
  /** The amount the values are for, in the unit. Usually 100, or the size of a portion. */
  per: number;
  kcal: number;
  /** `null` means unknown, never zero. */
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  portions?: SourcePortion[];
};

export type SourcePortion = {
  /** Only needed if there are several of the same kind. */
  name?: string;
  /** Shown as "1 piece", for example, if there's no name. A serving if missing. */
  kind?: Portion["kind"];
  /** In the unit of the food. */
  amount: number;
};

export type CheckedSource = {
  shipped: SourceFoods;
  /** Mistakes. A source with any can't be used. */
  problems: string[];
  /** Worth a look, but can be right. */
  warnings: string[];
};

/** Taken by Open Food Facts, which has its own format, and by foods the user adds. */
const RESERVED = ["off", "user", "nutridatabaze"];
const KINDS: Portion["kind"][] = ["package", "piece", "serving"];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_PORTION = 5000;

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() === value && value !== "";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const repeated = <T>(values: T[]): T[] => [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Checks a source and turns it into what the app loads, with all values per 100. */
export function checkSource(file: SourceFile): CheckedSource {
  const problems: string[] = [];
  const warnings: string[] = [];
  const { source, name, url, retrieved, basic, brand, aliases: brandAliases = [] } = file;
  if (!ID.test(source) || RESERVED.includes(source)) problems.push(`"${source}" can't be used as the id of a source`);
  if (!isText(name)) problems.push("The source has no name");
  if (!/^https:\/\//.test(url)) problems.push("The source has no https address");
  if (!isDay(retrieved)) problems.push(`"retrieved" isn't a day: ${retrieved}`);
  for (const id of repeated(file.foods.map((food) => food.id))) problems.push(`${id}: this id is used twice`);
  for (const title of repeated(file.foods.map((food) => food.name))) problems.push(`${title}: this name is used twice`);

  const foods = file.foods.map((food) => {
    const { id, unit, per, portions = [], aliases = [] } = food;
    const problem = (text: string) => problems.push(`${id}: ${text}`);
    if (!ID.test(id)) problem("ids can only have a to z, 0 to 9 and hyphens");
    if (!isText(food.name)) problem("no name, or spaces around it");
    if (unit !== "g" && unit !== "ml") problem(`the unit is "${unit}", not g or ml`);
    if (!isNumber(per) || per === 0) problem(`"per" is ${per}`);

    const per100 = (key: "kcal" | "protein" | "carbs" | "fat"): number | null => {
      const value: unknown = food[key];
      if (value === null && key !== "kcal") return null;
      if (!isNumber(value)) {
        problem(`${key} is ${value}`);
        return null;
      }
      return round1((value * 100) / per);
    };
    const [kcal, protein, carbs, fat] = [per100("kcal") ?? 0, per100("protein"), per100("carbs"), per100("fat")];
    // Pure fat has up to 902, depending on who calculated it.
    if (kcal > MAX_KCAL + 5) problem(`${kcal} kcal per 100 ${unit} is impossible`);
    const macros = (protein ?? 0) + (carbs ?? 0) + (fat ?? 0);
    // Rounded labels can add up to slightly more.
    if (macros > MAX_MACRO + 2) problem(`the macros add up to ${round1(macros)} g per 100 ${unit}`);
    if (protein !== null && carbs !== null && fat !== null) {
      const expected = 4 * protein + 4 * carbs + 9 * fat;
      // Fibre, alcohol and sweeteners have calories too, so this is only a hint.
      if (Math.abs(expected - kcal) > Math.max(20, 0.2 * kcal)) {
        warnings.push(`${id}: ${kcal} kcal per 100 ${unit}, but the macros add up to ${Math.round(expected)}`);
      }
    }

    for (const { amount, kind, name: size } of portions) {
      if (!isNumber(amount) || amount === 0 || amount > MAX_PORTION) problem(`a portion of ${amount} ${unit}`);
      if (kind !== undefined && !KINDS.includes(kind)) problem(`"${kind}" isn't a kind of portion`);
      if (size !== undefined && !isText(size)) problem("a portion's name is empty, or has spaces around it");
    }
    // The app shows the kind if there's no name.
    for (const size of repeated(portions.flatMap(({ name: size }) => size ?? []))) problem(`two portions are called "${size}"`);
    for (const kind of repeated(portions.flatMap(({ name: size, kind = "serving" }) => (size ? [] : [kind])))) {
      problem(`with several portions of the kind "${kind}", each needs a name`);
    }

    const sizes = portions.map(({ name: size, kind = "serving", amount }): Portion => ({ kind, ...(size && { name: size }), amount }));
    const words = [...aliases, ...brandAliases];
    return {
      id,
      name: food.name,
      brand: brand ?? null,
      per100: { kcal, protein, carbs, fat },
      unit,
      ...(sizes.length > 0 && { portions: sizes }),
      ...(words.length > 0 && { aliases: words }),
    };
  });
  return { shipped: { source, name, url, retrieved, ...(basic && { basic }), foods }, problems, warnings };
}

/** One food per line, so an update gives a readable git diff. */
export function serializeSource({ foods, ...header }: SourceFile | SourceFoods): string {
  const lines = foods.map((food) => `    ${JSON.stringify(food)}`).join(",\n");
  return `${JSON.stringify({ ...header, foods: [] }, null, 2).replace(/\[\]\n\}$/, `[\n${lines}\n  ]\n}`)}\n`;
}
