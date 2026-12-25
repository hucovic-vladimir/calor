import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { FoodRow } from "../src/foods/food-file.ts";
import { PHOTOS_URL } from "../src/photos.ts";
import { FOODS, logFood, useFoods } from "./helpers.ts";

const WITH_PHOTO: FoodRow[] = [
  ["8590000000021", "Malinový jogurt", "Olma", 100, 4, 14, 3, 12, "g", 150],
  ["8590000000022", "Malinový džem", null, 240, 0, 60, 0, 0],
];

/** Answers for the photo host, and returns the photos that were requested. */
async function mockPhotos(page: Page, broken = ""): Promise<string[]> {
  const requests: string[] = [];
  const body = readFileSync("public/icons/icon-192.png");
  await page.route(`${PHOTOS_URL}/**`, (route) => {
    const name = route.request().url().slice(PHOTOS_URL.length);
    requests.push(name);
    if (broken && name.includes(broken)) return route.abort();
    return route.fulfill({ body, contentType: "image/png", headers: { "access-control-allow-origin": "*" } });
  });
  return requests;
}

test("shows a small photo in lists and a large one with the amount", async ({ page }) => {
  await useFoods(page, [...FOODS, ...WITH_PHOTO]);
  const requests = await mockPhotos(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("searchbox").fill("malinovy");
  const jogurt = page.getByRole("list", { name: "Results" }).getByRole("button", { name: "Malinový jogurt" });
  await expect(jogurt.locator("img")).toHaveJSProperty("naturalWidth", 192);
  // 0 is a photo number too.
  expect(requests.sort()).toEqual(["/small/8590000000021.12.webp", "/small/8590000000022.0.webp"]);

  await jogurt.click();
  await expect(page.locator(".food-title img")).toHaveJSProperty("naturalWidth", 192);
  expect(requests).toContain("/large/8590000000021.12.webp");
  await page.getByRole("button", { name: "Save" }).click();
  const entry = page.getByRole("list", { name: "Entries" }).getByRole("button");
  await expect(entry.locator("img")).toBeVisible();
  await entry.click();
  await expect(page.locator(".food-title img")).toBeVisible();
});

test("shows a placeholder when there's no photo or it doesn't load", async ({ page }) => {
  await useFoods(page, [...FOODS, ...WITH_PHOTO]);
  const requests = await mockPhotos(page, "8590000000021");
  await page.goto("/");
  await logFood(page, "malinovy jogurt", "Malinový jogurt", "100");
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  const entries = page.getByRole("list", { name: "Entries" }).getByRole("button");
  await expect(entries.locator(".placeholder")).toHaveCount(2);
  await expect(entries.locator("img")).toHaveCount(0);
  await entries.filter({ hasText: "Rohlík" }).click();
  await expect(page.locator(".food-title .photo")).toHaveCount(0);
  expect(requests.every((name) => name.includes("8590000000021"))).toBe(true);
});
