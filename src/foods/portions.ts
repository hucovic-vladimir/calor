import type { Measure, Portion, Unit } from "../types.ts";

/** Label texts as entered on Open Food Facts. */
export type RawPortions = {
  /** Such as "150 g" or "4 x 125 g". */
  quantity: string | null;
  /** Such as "1 cup (85 g)". */
  serving: string | null;
  categories: string | null;
};

const UNITS: Record<string, { unit: Unit; factor: number }> = {
  kg: { unit: "g", factor: 1000 },
  g: { unit: "g", factor: 1 },
  gr: { unit: "g", factor: 1 },
  gram: { unit: "g", factor: 1 },
  l: { unit: "ml", factor: 1000 },
  dl: { unit: "ml", factor: 100 },
  cl: { unit: "ml", factor: 10 },
  ml: { unit: "ml", factor: 1 },
};
const AMOUNT = /(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|gram|gr|g|ml|cl|dl|l)(?![\p{L}\d])/giu;

const MIN_PACKAGE = 5;
const MAX_AMOUNT = 5000;
/** Usually the label's reference amount, not a real serving. */
const REFERENCE_AMOUNT = 100;

type Amount = { count: number; each: number; unit: Unit };

function readAmounts(text: string | null): Amount[] {
  return Array.from((text ?? "").matchAll(AMOUNT), ([, count, value, name]) => {
    const { unit, factor } = UNITS[(name ?? "").toLowerCase()]!;
    return { count: Number(count ?? 1), each: Number(value!.replace(",", ".")) * factor, unit };
  }).filter(({ count, each }) => count > 0 && each > 0);
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Finds the unit and the common amounts of a product. */
export function readPortions({ quantity, serving, categories }: RawPortions): Measure {
  // Ice cream is sold by volume, but its calories are often per 100 g, which is about twice the volume.
  const isIceCream = /ice-cream|frozen-dessert|sorbet/.test(categories ?? "");
  const usable = (amount: Amount) => !(isIceCream && amount.unit === "ml");
  const inPackage = readAmounts(quantity).filter(usable);
  const inServing = readAmounts(serving).filter(usable);

  // Some labels have both, such as "480 g (900 ml)".
  const unit = (inPackage.find((amount) => amount.unit === "g") ?? inPackage[0] ?? inServing[0])?.unit;
  if (!unit) return {};
  const sizes = inPackage.filter((amount) => amount.unit === unit);
  const pack = sizes.find((amount) => amount.count > 1) ?? sizes[0];

  const portions: Portion[] = [];
  const add = (kind: Portion["kind"], value: number, min: number, max = MAX_AMOUNT) => {
    const amount = round1(value);
    const isNew = portions.every((portion) => portion.amount !== amount);
    if (isNew && amount >= min && amount <= max) portions.push({ kind, amount });
  };
  if (pack) add("package", pack.count * pack.each, MIN_PACKAGE);
  if (pack && pack.count > 1) add("piece", pack.each, 1);
  const one = inServing.find((amount) => amount.unit === unit)?.each;
  if (one !== undefined && one !== REFERENCE_AMOUNT) add("serving", one, 1, pack && pack.count * pack.each);
  return portions.length > 0 ? { unit, portions } : { unit };
}
