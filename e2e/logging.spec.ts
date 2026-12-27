import { expect, test } from "@playwright/test";
import { PHOTOS_URL } from "../src/photos.ts";
import { FOODS, logFood, useFoods } from "./helpers.ts";

test("finds Rohlík in the real list, requesting only photos while typing", async ({ page }) => {
  await page.route(`${PHOTOS_URL}/**`, (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  const search = page.getByRole("searchbox", { name: "Search foods" });
  await expect(search).toBeFocused();
  await search.fill("x");
  await expect(page.getByRole("list", { name: "Results" })).toBeVisible();

  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await search.fill("");
  await search.pressSequentially("rohlik");
  await expect(page.getByRole("list", { name: "Results" }).getByText(/^Rohlík/).first()).toBeVisible();
  expect(requests.filter((url) => !url.startsWith(`${PHOTOS_URL}/small/`))).toEqual([]);
});

test("40 g of a 250 kcal food adds 100 kcal, and survives a reload", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill("rohlik");
  await page.getByRole("button", { name: /Rohlík tukový/ }).click();

  const amount = page.getByLabel(/^Amount in/);
  await expect(amount).toBeFocused();
  await expect(amount).toHaveValue("100");
  await amount.fill("40");
  await expect(page.getByTestId("preview")).toContainText("100 kcal");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByTestId("total-kcal")).toHaveText("100 kcal");
  await expect(page.getByTestId("total-protein")).toHaveText("3.6 g");
  await page.reload();
  await expect(page.getByTestId("total-kcal")).toHaveText("100 kcal");
});

test("accepts a decimal comma and refuses an empty amount", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill("jog bil");
  await page.getByRole("button", { name: /Bílý jogurt/ }).click();

  const amount = page.getByLabel(/^Amount in/);
  await amount.fill("");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toContainText("Enter an amount above 0");
  await amount.fill("12,5");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("8 kcal");
});

test("shows a total as incomplete when a food has no value for a macro", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await logFood(page, "zahadna", "Záhadná pomazánka", "100");
  await expect(page.getByTestId("total-fat")).toHaveText("unknown");
  await logFood(page, "rohlik", "Rohlík tukový", "100");
  await expect(page.getByTestId("total-fat")).toHaveText("≥ 2 g");
  await expect(page.getByTestId("total-protein")).toHaveText("19 g");
});

test("suggests recent foods with the last amount", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await logFood(page, "jogurt", "Bílý jogurt", "150");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("list", { name: "Recent" }).getByRole("button", { name: "Bílý jogurt" }).click();
  await expect(page.getByLabel(/^Amount in/)).toHaveValue("150");
});

test("going back from a food keeps the search", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill("rohl");
  await page.getByRole("button", { name: /Rohlík tukový/ }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("rohl");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
});

test("edits an entry, deletes it and undoes the delete", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await logFood(page, "rohlik", "Rohlík tukový", "40");

  await page.getByRole("button", { name: /Rohlík tukový/ }).click();
  await expect(page.getByLabel(/^Amount in/)).toHaveValue("40");
  await page.getByLabel(/^Amount in/).fill("80");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("200 kcal");

  await page.getByRole("button", { name: /Rohlík tukový/ }).click();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("0 kcal");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("200 kcal");
  await expect(page.getByRole("button", { name: "Undo" })).toBeHidden();
});

test("logs to another day and returns to it", async ({ page }) => {
  await useFoods(page);
  await page.clock.setFixedTime(new Date("2026-12-24T12:00:00+01:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByRole("heading", { name: "Yesterday" })).toContainText("Wed 23 December");
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  await expect(page.getByRole("heading", { name: "Yesterday" })).toBeVisible();
  await page.getByRole("navigation").getByRole("button", { name: "Today" }).click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(page.getByTestId("total-kcal")).toHaveText("0 kcal");
});

test("an entry at 00:30 Prague time lands on the local day", async ({ page }) => {
  await useFoods(page);
  // Still 24 December in UTC.
  await page.clock.setFixedTime(new Date("2026-12-25T00:30:00+01:00"));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toContainText("Fri 25 December");
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  await expect(page.getByTestId("total-kcal")).toHaveText("100 kcal");
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("0 kcal");
});

test("moves to the new day when the app stays open past midnight", async ({ page }) => {
  await useFoods(page);
  await page.clock.install({ time: new Date("2026-12-24T23:58:00+01:00") });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toContainText("Thu 24 December");
  await page.clock.runFor("05:00");
  await expect(page.getByRole("heading", { name: "Today" })).toContainText("Fri 25 December");
});

test("updating the food list leaves past entries unchanged", async ({ page }) => {
  await useFoods(page);
  await page.goto("/");
  await logFood(page, "rohlik", "Rohlík tukový", "40");

  await useFoods(page, [["8590000000001", "Rohlík nový", "Pekárna", 500, 9, 50, 2], ...FOODS.slice(1)]);
  await page.reload();
  await expect(page.getByTestId("total-kcal")).toHaveText("100 kcal");
  await expect(page.getByRole("button", { name: /Rohlík tukový/ })).toBeVisible();
  // New entries use the new values.
  await logFood(page, "rohlik", "Rohlík nový", "40");
  await expect(page.getByTestId("total-kcal")).toHaveText("300 kcal");
});

test("explains a failed food list and recovers", async ({ page }) => {
  await useFoods(page);
  await page.route("**/data/foods.json", (route) => route.abort(), { times: 1 });
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await expect(page.getByRole("alert")).toContainText("The food list didn't load");
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("searchbox").fill("rohlik");
  await expect(page.getByRole("button", { name: /Rohlík tukový/ })).toBeVisible();
});
