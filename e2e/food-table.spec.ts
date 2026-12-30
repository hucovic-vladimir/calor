import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import type { SourceFoods } from "../src/foods/food-file.ts";
import { FOODS, useFoods } from "./helpers.ts";

const BASE: SourceFoods = {
  source: "base",
  name: "Test basics",
  url: "https://example.com",
  retrieved: "2026-12-30",
  basic: true,
  foods: [
    {
      id: "vejce-syrove",
      name: "Vejce syrové",
      brand: null,
      per100: { kcal: 150, protein: 12, carbs: 1, fat: 10 },
      unit: "g",
      portions: [{ kind: "piece", amount: 50 }],
    },
  ],
};
// Made-up values: the real ones may not be passed on.
const TABLE = [
  "OrigFdCd; OrigFdNm; EngFdNam; ENERC [kcal]; FAT [g]; CHO [g]; PROT [g]",
  "0078; Vejce slepičí; Egg, hen; 200; 11; 2; 22",
  "9001; Vejce pštrosí; Egg, ostrich; 300; 20; 1; 25",
].join("\r\n");

const addFile = (page: Page, text: string, name = "NutriDatabaze-v11.26-data-export.csv") =>
  page.getByLabel("Choose the NutriDatabaze.cz file").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
async function search(page: Page, query: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill(query);
  return page.getByRole("list", { name: "Results" }).getByRole("listitem");
}

test.beforeEach(({ page }) => useFoods(page, FOODS, [BASE]));

test("the user's own NutriDatabaze.cz file changes values, adds foods, and stays on the device", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => request.method() !== "GET" && sent.push(request.url()));

  await page.goto("/settings");
  await addFile(page, TABLE);
  await expect(page.getByTestId("food-table")).toContainText("2 foods, version 11.26");
  await expect(page.getByTestId("food-table")).toContainText("1 of the app's own foods use its values");
  await expect(page.getByText("Na základě dat z NutriDatabaze.cz, verze 11.26, ÚZEI, Praha")).toBeVisible();

  const results = await search(page, "vejce");
  await expect(results).toHaveText([/Vejce syrové\s*200/, /Vejce pštrosí\s*300/]);
  await results.first().getByRole("button").click();
  await expect(page.getByText("NutriDatabaze.cz: Vejce slepičí")).toBeVisible();
  await page.getByRole("button", { name: "1 piece (50 g)" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("100 kcal");

  await page.goto("/settings");
  const download = page.waitForEvent("download");
  // Without a share sheet, the export is a download.
  await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined }));
  await page.getByRole("button", { name: "Export" }).click();
  const exported = await readFile(await (await download).path(), "utf8");
  expect(exported).toContain("Vejce syrové");
  expect(exported).not.toContain("pštrosí");
  expect(sent).toEqual([]);
});

test("the file can be removed, and that can be undone", async ({ page }) => {
  await page.goto("/settings");
  await addFile(page, TABLE);
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByTestId("food-table")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("food-table")).toBeVisible();

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByTestId("food-table")).toHaveCount(0);
  await expect(await search(page, "vejce")).toHaveText([/Vejce syrové\s*150/]);
});

test("another file changes nothing", async ({ page }) => {
  await page.goto("/settings");
  await addFile(page, "datum;hodnota\r\n1;2", "banka.csv");
  await expect(page.getByRole("alert")).toContainText("isn't the export file of NutriDatabaze.cz");
  await expect(page.getByTestId("food-table")).toHaveCount(0);
});
