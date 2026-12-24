import type { Nutrients } from "./types.ts";

export const MACROS = ["protein", "carbs", "fat"] as const;
export type Macro = (typeof MACROS)[number];
export const MACRO_LABELS: Record<Macro, string> = { protein: "Protein", carbs: "Carbs", fat: "Fat" };

/** No food has more than this per 100 g: pure fat is about 900 kcal. */
export const MAX_KCAL = 900;
export const MAX_MACRO = 100;

/** A sum that remembers how many of its parts had no value. */
export type Total = { value: number; known: number; missing: number };
export type Totals = Record<"kcal" | Macro, Total>;

export function nutrientsFor(per100: Nutrients, amount: number): Nutrients {
  const scale = (value: number | null) => (value === null ? null : (value * amount) / 100);
  return {
    kcal: (per100.kcal * amount) / 100,
    protein: scale(per100.protein),
    carbs: scale(per100.carbs),
    fat: scale(per100.fat),
  };
}

export function sumNutrients(entries: { per100: Nutrients; amount: number }[]): Totals {
  const empty = (): Total => ({ value: 0, known: 0, missing: 0 });
  const totals: Totals = { kcal: empty(), protein: empty(), carbs: empty(), fat: empty() };
  for (const entry of entries) {
    const nutrients = nutrientsFor(entry.per100, entry.amount);
    for (const key of ["kcal", ...MACROS] as const) {
      const value = nutrients[key];
      if (value === null) {
        totals[key].missing++;
      } else {
        totals[key].value += value;
        totals[key].known++;
      }
    }
  }
  return totals;
}
