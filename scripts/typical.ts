import type { FoodRow } from "../src/foods/food-file.ts";
import { normalize } from "../src/foods/search.ts";
import type { Unit } from "../src/types.ts";
import type { SourceFood } from "./sources.ts";

/** A plain food whose values are worked out from the products of many brands. */
export type TypicalFood = Pick<SourceFood, "id" | "name" | "aliases" | "portions"> & {
  /** Grams if missing. */
  unit?: Unit;
  /** Its products, by normalised name: lower case, no diacritics or punctuation. */
  match: RegExp;
  not?: RegExp;
  /** Grams per 100, to tell apart kinds such as whole and skimmed milk. */
  fat?: [min: number, max: number];
  carbs?: [min: number, max: number];
  /**
   * For foods with few different products, such as rolls, which are mostly sold loose:
   * Slovak products count too, and three are enough.
   */
  few?: true;
};

type Values = [kcal: number, protein: number, carbs: number, fat: number];
type Product = { name: string; values: Values };

const MIN_PRODUCTS = 5;
const MIN_FEW = 3;
/** Products further away than this many standard deviations don't count. */
const OUTLIER = 3;
/** Turns the median distance from the median into a standard deviation. */
const MAD_TO_SD = 1.4826;
/** The middle half of the products has to be this close together, or there's no typical value. */
const MAX_SPREAD = 0.2;

export function quantile(values: number[], share: number): number {
  const sorted = values.toSorted((a, b) => a - b);
  const place = (sorted.length - 1) * share;
  const [low, high] = [sorted[Math.floor(place)]!, sorted[Math.ceil(place)]!];
  return low + (high - low) * (place % 1);
}
const median = (values: number[]): number => quantile(values, 0.5);
const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Labels whose calories don't fit their own macros have a typing mistake somewhere. */
function fits([kcal, protein, carbs, fat]: Values): boolean {
  return Math.abs(4 * protein + 4 * carbs + 9 * fat - kcal) <= Math.max(15, 0.15 * kcal);
}

/** Leaves out products where any value is far from the others. */
export function withoutOutliers(products: Product[]): Product[] {
  const limits = ([0, 1, 2, 3] as const).map((key) => {
    const values = products.map((product) => product.values[key]);
    const middle = median(values);
    const deviation = MAD_TO_SD * median(values.map((value) => Math.abs(value - middle)));
    // Many labels are the same, so the deviation can be 0. Small differences are still fine.
    return { middle, reach: OUTLIER * Math.max(deviation, 0.03 * middle, key === 0 ? 2 : 0.5) };
  });
  return products.filter(({ values }) => limits.every(({ middle, reach }, key) => Math.abs(values[key]! - middle) <= reach));
}

/** `czech` is how many of the rows are marked for Czechia. They come first. */
export function makeTypical(foods: TypicalFood[], rows: FoodRow[], czech: number): { foods: SourceFood[]; report: string[] } {
  const products = rows.flatMap(([, name, brand, kcal, protein, carbs, fat], row) => {
    if (protein === null || carbs === null || fat === null) return [];
    const values: Values = [kcal, protein, carbs, fat];
    return fits(values) ? [{ name: normalize(name), brand: normalize(brand ?? ""), values, foreign: row >= czech }] : [];
  });
  const report: string[] = [];

  const made = foods.flatMap(({ id, name, aliases, portions, unit = "g", match, not, fat, carbs, few }): SourceFood[] => {
    const within = (value: number, range?: [number, number]) => !range || (value >= range[0] && value <= range[1]);
    const found = products.filter(
      (product) =>
        match.test(product.name) &&
        !not?.test(product.name) &&
        (few || !product.foreign) &&
        within(product.values[2], carbs) &&
        within(product.values[3], fat),
    );
    // The same product is often listed once per package size.
    const different = [...new Map(found.map((product) => [`${product.brand} ${product.values.join(" ")}`, product])).values()];
    // With only three or four, there's no telling which one is the outlier. The spread is still checked.
    const used = different.length < MIN_PRODUCTS ? different : withoutOutliers(different);
    if (used.length < (few ? MIN_FEW : MIN_PRODUCTS)) {
      report.push(`${name}: left out, only ${used.length} products`);
      return [];
    }
    const kcals = used.map(({ values }) => values[0]);
    const [low, high] = [quantile(kcals, 0.25), quantile(kcals, 0.75)];
    const kcal = median(kcals);
    if ((high - low) / kcal > MAX_SPREAD) {
      report.push(`${name}: left out, too different (${Math.round(low)} to ${Math.round(high)} kcal)`);
      return [];
    }
    const [protein, carb, fats] = ([1, 2, 3] as const).map((key) => round1(median(used.map(({ values }) => values[key]))));
    report.push(`${name}: ${round1(kcal)} kcal, from ${used.length} of ${different.length} products, half of them ${Math.round(low)} to ${Math.round(high)}`);
    return [
      {
        id,
        name,
        ...(aliases && { aliases }),
        unit,
        per: 100,
        kcal: round1(kcal),
        protein: protein!,
        carbs: carb!,
        fat: fats!,
        ...(portions && { portions }),
      },
    ];
  });
  return { foods: made, report };
}
