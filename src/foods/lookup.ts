import type { Measure, Nutrients } from "../types.ts";
import { cleanBrand, cleanNutrients, cleanText } from "./clean.ts";
import { readPortions } from "./portions.ts";

/**
 * Looks up one product on Open Food Facts. This is the only request the app
 * makes to another site, so a move to version 3 of their API only changes this file.
 */
const PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product";
const FIELDS = "code,product_name,brands,nutriments,quantity,serving_size,categories_tags";
const TIMEOUT_MS = 10_000;

export type LookupResult =
  /** `name` can be empty. `per100` is null if there are no usable calories. */
  | { status: "found"; name: string; brand: string | null; per100: Nutrients | null; measure: Measure }
  | { status: "missing" | "offline" | "busy" | "failed" };

/** Sends one request and never retries: the limit is 15 per minute. */
export async function lookUpProduct(code: string): Promise<LookupResult> {
  if (!navigator.onLine) return { status: "offline" };
  try {
    const response = await fetch(`${PRODUCT_URL}/${code}.json?fields=${FIELDS}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 429 || response.status === 503) return { status: "busy" };
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "failed" };
    return readProduct(await response.json());
  } catch {
    return { status: "failed" };
  }
}

export function readProduct(body: unknown): LookupResult {
  const product = field(body, "product");
  if (field(body, "status") === 0 || typeof product !== "object" || product === null) return { status: "missing" };
  // The answer can also hold `nutriments_estimated`: guesses from the ingredients, so not used.
  const nutriments = field(product, "nutriments");
  const nutrients = cleanNutrients({
    kcal: asText(field(nutriments, "energy-kcal_100g")),
    kj: asText(field(nutriments, "energy-kj_100g")),
    energy: asText(field(nutriments, "energy_100g")),
    protein: asText(field(nutriments, "proteins_100g")),
    carbs: asText(field(nutriments, "carbohydrates_100g")),
    fat: asText(field(nutriments, "fat_100g")),
  });
  return {
    status: "found",
    name: cleanText(asText(field(product, "product_name"))),
    brand: cleanBrand(asText(field(product, "brands"))),
    per100: typeof nutrients === "string" ? null : nutrients.per100,
    measure: readPortions({
      quantity: asText(field(product, "quantity")),
      serving: asText(field(product, "serving_size")),
      categories: String(field(product, "categories_tags") ?? ""),
    }),
  };
}

const field = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;

const asText = (value: unknown): string | null =>
  typeof value === "string" || typeof value === "number" ? String(value) : null;
