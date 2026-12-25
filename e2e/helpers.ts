import { expect, type Page } from "@playwright/test";
import { serializeFoodFile, type FoodRow } from "../src/foods/food-file.ts";

export const FOODS: FoodRow[] = [
  ["8590000000001", "Rohlík tukový", "Pekárna", 250, 9, 50, 2],
  ["8590000000002", "Bílý jogurt", "Olma", 60, 4, 5, 3],
  ["8590000000003", "Záhadná pomazánka", null, 200, 10, 5, null],
];

/** Replaces the shipped food lists with a small, predictable one. */
export async function useFoods(page: Page, foods: FoodRow[] = FOODS): Promise<void> {
  const serve = (path: string, rows: FoodRow[]) =>
    page.route(path, (route) => route.fulfill({ contentType: "application/json", body: serializeFoodFile("test", rows) }));
  await serve("**/data/foods.json", foods);
  await serve("**/data/staples.json", []);
}

export async function logFood(page: Page, query: string, name: string, amount: string): Promise<void> {
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox", { name: "Search foods" }).fill(query);
  await page.getByRole("list", { name: "Results" }).getByRole("button", { name }).first().click();
  await page.getByLabel("Amount in g or ml").fill(amount);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("list", { name: "Entries" }).getByRole("button", { name }).first()).toBeVisible();
}
