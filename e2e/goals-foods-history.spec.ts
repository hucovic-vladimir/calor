import { expect, test, type Page } from "@playwright/test";
import { logFood, useFoods } from "./helpers.ts";

const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();

test("goals show on Today, each one optional", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await expect(page.getByTestId("goal-kcal")).toBeHidden();
  await tab(page, "Settings");
  await page.getByLabel("Energy in kcal").fill("2000");
  await page.getByLabel("Protein in g").fill("99,5");
  await page.getByLabel("Fat in g").fill("abc");
  await expect(page.getByRole("alert")).toContainText("Enter a number above 0");

  await tab(page, "Food");
  await expect(page.getByTestId("goal-kcal")).toHaveText("2,000 left of 2,000");
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  await expect(page.getByTestId("goal-kcal")).toHaveText("1,900 left of 2,000");
  await expect(page.getByTestId("total-protein")).toHaveText("3.6 g of 100 g");
  await expect(page.getByTestId("total-fat")).toHaveText("0.8 g");
  await logFood(page, "rohlik", "Rohlík tukový", "1000");
  await expect(page.getByTestId("goal-kcal")).toHaveText("600 over the goal of 2,000");

  await page.reload();
  await tab(page, "Settings");
  await expect(page.getByLabel("Energy in kcal")).toHaveValue("2000");
  await page.getByLabel("Energy in kcal").fill("");
  await tab(page, "Food");
  await expect(page.getByTestId("goal-kcal")).toBeHidden();
});

test("adds a food by hand, logs it and finds it again", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill("Domácí guláš");
  await expect(page.getByText("You can add it manually.")).toBeVisible();
  await page.getByRole("button", { name: "Add manually" }).click();

  await expect(page.getByLabel("Name")).toHaveValue("Domácí guláš");
  await page.getByLabel("Energy in kcal").fill("1046");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert")).toContainText("Did you enter the kJ value?");
  await expect(page.getByLabel("Energy in kcal")).toBeFocused();
  await page.getByLabel("Energy in kcal").fill("120,5");
  await page.getByLabel("Protein in g").fill("9");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel(/^Amount in/).fill("200");
  await expect(page.getByTestId("preview")).toContainText("241 kcal");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("241 kcal");
  // Carbs were left empty, so they're unknown rather than 0.
  await expect(page.getByTestId("total-carbs")).toHaveText("unknown");

  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill("gulas dom");
  await expect(page.getByRole("list", { name: "Results" }).getByRole("button", { name: "Domácí guláš" })).toBeVisible();
});

test("editing or deleting an added food leaves past entries alone", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("button", { name: "Add manually" }).click();
  await page.getByLabel("Name").fill("Polévka");
  await page.getByLabel("Energy in kcal").fill("50");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("50 kcal");

  await tab(page, "Settings");
  await page.getByRole("button", { name: "Foods you added" }).click();
  await page.getByRole("button", { name: "Polévka" }).click();
  await page.getByLabel("Energy in kcal").fill("80");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Polévka" })).toContainText("80 kcal");

  await page.getByRole("button", { name: "Polévka" }).click();
  await page.getByRole("button", { name: "Delete food" }).click();
  await expect(page.getByText("None yet.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Polévka" })).toBeVisible();

  await page.getByRole("button", { name: "Back" }).click();
  await tab(page, "Food");
  await expect(page.getByTestId("total-kcal")).toHaveText("50 kcal");
});

test("history averages only days with entries, and a tapped day opens", async ({ page }) => {
  await useFoods(page);
  await page.clock.setFixedTime(new Date("2026-12-24T12:00:00+01:00"));
  await page.goto("/");
  await tab(page, "History");
  await expect(page.getByText("Nothing logged in the last 7 days.")).toBeVisible();
  await tab(page, "Food");

  await logFood(page, "rohlik", "Rohlík tukový", "40"); // 100 kcal today
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mon 21 December");
  await logFood(page, "rohlik", "Rohlík tukový", "120"); // 300 kcal
  await logFood(page, "zahadna", "Záhadná pomazánka", "50"); // 100 kcal, fat unknown
  for (let i = 0; i < 10; i++) await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fri 11 December");
  await logFood(page, "rohlik", "Rohlík tukový", "400"); // 1000 kcal, outside 7 days

  await tab(page, "History");
  await expect(page.getByTestId("average-kcal")).toHaveText("250 kcal");
  await expect(page.getByTestId("average-fat")).toHaveText("≥ 1.6 g");
  await expect(page.getByText("Counts only the 2 days with entries, including today so far.")).toBeVisible();
  await page.getByRole("button", { name: "30 days" }).click();
  await expect(page.getByTestId("average-kcal")).toHaveText("500 kcal");

  // From the list, then back to the same period.
  await page.getByRole("list", { name: "Days" }).getByRole("button", { name: "Fri 11 December" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("1,000 kcal");
  await page.goBack();
  await expect(page.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");

  // From the chart: the fourth of seven columns is 21 December.
  await page.getByRole("button", { name: "7 days" }).click();
  const chart = page.getByRole("img", { name: /Bar chart/ });
  const box = (await chart.boundingBox())!;
  const plotLeft = 42;
  await chart.click({ position: { x: plotLeft + ((box.width - plotLeft) * 3.5) / 7, y: 100 } });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mon 21 December");
  // Adding from there stays on that day.
  await logFood(page, "jogurt", "Bílý jogurt", "100");
  await expect(page.getByTestId("total-kcal")).toHaveText("460 kcal");
});

test("adding from History ends on Today", async ({ page }) => {
  await useFoods(page);
  await page.goto("/history");
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
});

test("Settings shows the food list version and credits the sources", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByTestId("food-list-version")).toHaveText(/^Version \d{4}-\d\d-\d\d, with 2\d,\d{3} products/);
  await expect(page.getByRole("link", { name: "Open Food Facts", exact: true })).toHaveAttribute("href", /openfoodfacts\.org/);
  await expect(page.getByRole("link", { name: /ODbL/ })).toBeVisible();
});
