import { expect, type Page } from "@playwright/test";
import { serializeFoodFile, type FoodRow, type SourceFoods, type SourceInfo } from "../src/foods/food-file.ts";

export const FOODS: FoodRow[] = [
  ["8590000000001", "Rohlík tukový", "Pekárna", 250, 9, 50, 2],
  ["8590000000002", "Bílý jogurt", "Olma", 60, 4, 5, 3],
  ["8590000000003", "Záhadná pomazánka", null, 200, 10, 5, null],
];

/** Replaces the shipped food lists with a small, predictable one. */
export async function useFoods(page: Page, foods: FoodRow[] = FOODS, sources: SourceFoods[] = []): Promise<void> {
  const serve = (file: string, body: string) =>
    page.route(`**/data/${file}.json`, (route) => route.fulfill({ contentType: "application/json", body }));
  const list = sources.map(({ foods, ...info }): SourceInfo => ({ ...info, count: foods.length }));
  await serve("foods", serializeFoodFile("test", foods, foods.length));
  await serve("sources", JSON.stringify(list));
  for (const source of sources) await serve(source.source, JSON.stringify(source));
}

export async function logFood(page: Page, query: string, name: string, amount: string): Promise<void> {
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox", { name: "Search foods" }).fill(query);
  await page.getByRole("list", { name: "Results" }).getByRole("button", { name }).first().click();
  await page.getByLabel(/^Amount in/).fill(amount);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("list", { name: "Entries" }).getByRole("button", { name }).first()).toBeVisible();
}
