import { expect, test, type Page } from "@playwright/test";
import type { FoodRow } from "../src/foods/food-file.ts";
import { FOODS, logFood, useFoods } from "./helpers.ts";

const SIZED: FoodRow[] = [
  ["8590000000011", "Jahodový jogurt", "Olma", 100, 4, 14, 3, 4, "g", 600, 150, 30],
  ["8590000000012", "Kofola", null, 32, 0, 8, 0, null, "ml", 1500],
];
test.beforeEach(({ page }) => useFoods(page, [...FOODS, ...SIZED]));

async function choose(page: Page, query: string, name: string) {
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill(query);
  await page.getByRole("list", { name: "Results" }).getByRole("button", { name }).click();
}
const size = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("fills in the amount from the package, and adds one with each tap", async ({ page }) => {
  await page.goto("/");
  await choose(page, "jahodovy", "Jahodový jogurt");
  const amount = page.getByLabel(/^Amount in/);
  await size(page, "1 piece (150 g)").click();
  await expect(amount).toHaveValue("150");
  await expect(page.getByTestId("preview")).toContainText("150 kcal");
  await size(page, "1 piece (150 g)").click();
  await expect(amount).toHaveValue("300");
  await expect(size(page, "2 pieces (300 g)")).toHaveAttribute("aria-pressed", "true");

  // Another size starts again from one, and so does typing.
  await size(page, "1 package (600 g)").click();
  await expect(amount).toHaveValue("600");
  await expect(size(page, "1 piece (150 g)")).toHaveAttribute("aria-pressed", "false");
  await size(page, "1 serving (30 g)").click();
  await amount.fill("45");
  await size(page, "1 serving (30 g)").click();
  await expect(amount).toHaveValue("30");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("30 kcal");

  // One tap means one piece, even if the last amount was the same.
  await choose(page, "jahodovy", "Jahodový jogurt");
  await expect(amount).toHaveValue("30");
  await size(page, "1 serving (30 g)").click();
  await expect(amount).toHaveValue("30");
});

test("shows drinks in ml, also after a food list update", async ({ page }) => {
  await page.goto("/");
  await choose(page, "kofola", "Kofola");
  await expect(page.getByText("32 kcal per 100 ml")).toBeVisible();
  await page.getByLabel("Amount in ml").fill("500");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("list", { name: "Entries" })).toContainText("500 ml");
  await page.getByRole("list", { name: "Entries" }).getByRole("button").click();
  await size(page, "1 package (1,500 ml)").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("480 kcal");

  await useFoods(page);
  await page.reload();
  await expect(page.getByRole("list", { name: "Entries" })).toContainText("1,500 ml");
});

test("foods without sizes work as before", async ({ page }) => {
  await page.goto("/");
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  await expect(page.getByRole("list", { name: "Entries" })).toContainText("40 g");
  await page.getByRole("list", { name: "Entries" }).getByRole("button").click();
  await expect(page.getByLabel("Amount in g or ml")).toHaveValue("40");
  await expect(page.getByRole("group", { name: "Common amounts" })).toBeHidden();
});

test("a food added by hand can have a package size and a unit", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("button", { name: "Add manually" }).click();
  await page.getByLabel("Name").fill("Domácí limonáda");
  await page.getByRole("button", { name: "Millilitres" }).click();
  await page.getByLabel("Package in ml").fill("750");
  await page.getByLabel("Energy in kcal").fill("20");
  await page.getByRole("button", { name: "Continue" }).click();
  await size(page, "1 package (750 ml)").click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("150 kcal");

  await page.goto("/my-foods");
  await page.getByRole("button", { name: "Domácí limonáda" }).click();
  await expect(page.getByLabel("Package in ml")).toHaveValue("750");
  await page.getByLabel("Package in ml").fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Foods you added" })).toBeVisible();
  await page.goto("/");
  await choose(page, "limonada", "Domácí limonáda");
  await expect(page.getByLabel("Amount in ml")).toBeVisible();
  await expect(page.getByRole("group", { name: "Common amounts" })).toBeHidden();
});

test("restaurant foods can be found by nickname and have named sizes", async ({ page }) => {
  const url = "https://example.com/menu";
  const fries = {
    id: "hranolky",
    name: "Hranolky",
    brand: "Bobby's",
    per100: { kcal: 300, protein: 4, carbs: 36, fat: 14 },
    unit: "g" as const,
    portions: [
      { kind: "serving" as const, name: "Malé", amount: 80 },
      { kind: "serving" as const, name: "Velké", amount: 150 },
    ],
    aliases: ["bobík"],
  };
  await useFoods(page, FOODS, [{ source: "bobbys", name: "Bobby's", url, retrieved: "2026-12-30", foods: [fries] }]);
  await page.goto("/");
  await choose(page, "bobbys", "Hranolky");
  await size(page, "Malé (80 g)").click();
  await expect(page.getByLabel("Amount in g")).toHaveValue("80");
  await size(page, "Velké (150 g)").click();
  await expect(size(page, "Malé (80 g)")).toHaveAttribute("aria-pressed", "false");
  await size(page, "Velké (150 g)").click();
  await expect(size(page, "2 × Velké (300 g)")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("900 kcal");

  await choose(page, "bobik", "Hranolky");
  await expect(page.getByLabel("Amount in g")).toHaveValue("300");

  await page.goto("/settings");
  await expect(page.getByRole("listitem").filter({ hasText: "as of 30 December 2026" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bobby's" })).toHaveAttribute("href", url);
});
