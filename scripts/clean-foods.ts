import {
  cleanBrand,
  cleanNutrients,
  cleanText,
  parseNumber,
  type NutrientProblem,
  type RawNutrients,
} from "../src/foods/clean.ts";
import { measureToColumns, type FoodRow } from "../src/foods/food-file.ts";
import { readPortions, type RawPortions } from "../src/foods/portions.ts";

/** A product as exported by DuckDB. Every value is still the raw text. */
export type RawProduct = RawNutrients &
  RawPortions & {
    code: string | null;
    name: string | null;
    brand: string | null;
    modified: string | null;
  };

export type DropReason = "no barcode" | "no name" | NutrientProblem | "duplicate barcode";

export type CleanResult = {
  rows: FoodRow[];
  dropped: Record<DropReason, number>;
  kcalFromKj: number;
  kjEnteredAsKcal: { name: string; before: number; after: number }[];
};

export function cleanProducts(products: RawProduct[]): CleanResult {
  const dropped: Record<DropReason, number> = {
    "no barcode": 0,
    "no name": 0,
    "no calorie value": 0,
    "negative value": 0,
    "over 900 kcal": 0,
    "macro over 100 g": 0,
    "duplicate barcode": 0,
  };
  const kjEnteredAsKcal: CleanResult["kjEnteredAsKcal"] = [];
  let kcalFromKj = 0;
  const byCode = new Map<string, { row: FoodRow; modified: number }>();

  for (const product of products) {
    const code = (product.code ?? "").trim();
    if (!code) {
      dropped["no barcode"]++;
      continue;
    }
    const name = cleanText(product.name);
    if (!name) {
      dropped["no name"]++;
      continue;
    }
    const nutrients = cleanNutrients(product);
    if (typeof nutrients === "string") {
      dropped[nutrients]++;
      continue;
    }

    const modified = parseNumber(product.modified) ?? 0;
    const existing = byCode.get(code);
    if (existing) {
      dropped["duplicate barcode"]++;
      if (existing.modified >= modified) continue;
    }

    const { kcal, protein, carbs, fat } = nutrients.per100;
    if (nutrients.kcalFromKj) kcalFromKj++;
    if (nutrients.kjEnteredAsKcal !== null) {
      kjEnteredAsKcal.push({ name, before: nutrients.kjEnteredAsKcal, after: kcal });
    }
    const measure = measureToColumns(readPortions(product));
    byCode.set(code, { modified, row: [code, name, cleanBrand(product.brand), kcal, protein, carbs, fat, null, ...measure] });
  }

  const rows = [...byCode.values()].map((entry) => entry.row).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return { rows, dropped, kcalFromKj, kjEnteredAsKcal };
}
