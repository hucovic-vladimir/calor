import { expect, test, type Page, type Route } from "@playwright/test";
import type { FoodRow } from "../src/foods/food-file.ts";
import { cameraStates, fakeCamera } from "./camera.ts";
import { FOODS, useFoods } from "./helpers.ts";

const LISTED = "8594001021642";
const UNLISTED = "8593807234225";

const SCANNABLE: FoodRow[] = [
  [LISTED, "Minerálka", "Magnesia", 20, 0, 5, 0],
  ["0036000291452", "Peanut butter", null, 600, 25, 20, 50],
  ["0042100005264", "Cola", null, 42, 0, 10.6, 0],
  ["40084107", "Bonbon", null, 550, 6, 57, 33],
];
test.beforeEach(({ page }) => useFoods(page, [...FOODS, ...SCANNABLE]));

async function openScanner(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("button", { name: "Scan barcode" }).click();
  await expect(page.getByRole("heading", { name: "Scan barcode" })).toBeVisible();
}

/** Answers for Open Food Facts, and returns the addresses that were requested. */
async function mockLookup(page: Page, answer: (route: Route) => Promise<void>): Promise<string[]> {
  const requests: string[] = [];
  await page.route("https://world.openfoodfacts.org/**", (route) => {
    requests.push(route.request().url());
    return answer(route);
  });
  return requests;
}

async function typeBarcode(page: Page, code: string) {
  await page.getByLabel("Or type the barcode").fill(code);
  await page.getByRole("button", { name: "Find food" }).click();
}

test("scans a listed product without going online, and turns the camera off", async ({ page }) => {
  const requests = await mockLookup(page, (route) => route.abort());
  await fakeCamera(page, LISTED);
  await openScanner(page);
  await expect(page.getByText("Minerálka")).toBeVisible();
  expect(await cameraStates(page)).toEqual(["ended"]);
  expect(requests).toEqual([]);
  await page.getByLabel(/^Amount in/).fill("500");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("100 kcal");
});

const OTHER_TYPES = [
  ["UPCA", "036000291452", "Peanut butter"],
  ["UPCE", "04252614", "Cola"],
  ["EAN8", "40084107", "Bonbon"],
] as const;
for (const [format, code, name] of OTHER_TYPES) {
  test(`scans ${format} codes`, async ({ page }) => {
    await fakeCamera(page, code, format);
    await openScanner(page);
    await expect(page.getByText(name)).toBeVisible();
  });
}

test("looks up an unlisted product once, saves it after a review, and knows it next time", async ({ page }) => {
  const nutriments = { "energy-kcal_100g": 150, proteins_100g: 8, carbohydrates_100g: 12.5 };
  const requests = await mockLookup(page, (route) =>
    route.fulfill({
      json: { status: 1, product: { product_name: "Tvarohový dezert", brands: "Olma", nutriments, quantity: "4 x 90 g" } },
    }),
  );
  await fakeCamera(page, UNLISTED);
  await openScanner(page);
  await expect(page.getByRole("heading", { name: "Check food" })).toBeVisible();
  await expect(page.getByText("Found on Open Food Facts.")).toBeVisible();
  await expect(page.getByText(`Barcode ${UNLISTED}`)).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Tvarohový dezert");
  await expect(page.getByLabel("Carbs in g")).toHaveValue("12.5");
  await expect(page.getByLabel("Fat in g")).toHaveValue("");
  await expect(page.getByLabel("Package in g")).toHaveValue("360");
  await page.getByLabel("Energy in kcal").fill("160");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("button", { name: "1 piece (90 g)" })).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("total-kcal")).toHaveText("160 kcal");
  await expect(page.getByTestId("total-fat")).toHaveText("unknown");
  expect(requests).toEqual([
    `https://world.openfoodfacts.org/api/v2/product/${UNLISTED}.json?fields=code,product_name,brands,nutriments,quantity,serving_size,categories_tags`,
  ]);

  await openScanner(page);
  await expect(page.getByLabel(/^Amount in/)).toBeVisible();
  await expect(page.getByText("Tvarohový dezert")).toBeVisible();
  expect(requests).toHaveLength(1);
});

const FAILURES: [string, (route: Route) => Promise<void>, string][] = [
  ["a product missing (404)", (route) => route.fulfill({ status: 404, json: { status: 0 } }), "isn't on Open Food Facts"],
  ["a product missing (200)", (route) => route.fulfill({ json: { status: 0 } }), "isn't on Open Food Facts"],
  ["too many requests", (route) => route.fulfill({ status: 429 }), "getting too many requests"],
  ["an overloaded server", (route) => route.fulfill({ status: 503 }), "getting too many requests"],
  ["no answer", (route) => route.abort(), "couldn't be reached"],
  [
    "no calories",
    (route) => route.fulfill({ json: { status: 1, product: { product_name: "Voda", nutriments: {} } } }),
    "has no usable calories",
  ],
];
for (const [name, answer, message] of FAILURES) {
  test(`opens the manual form with the barcode after ${name}`, async ({ page }) => {
    const requests = await mockLookup(page, answer);
    await fakeCamera(page, UNLISTED);
    await openScanner(page);
    await expect(page.getByRole("heading", { name: "Add manually" })).toBeVisible();
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByText(`Barcode ${UNLISTED}`)).toBeVisible();
    await expect(page.getByLabel("Energy in kcal")).toHaveValue("");
    // Reloading must not look it up again.
    await page.reload();
    await expect(page.getByText(`Barcode ${UNLISTED}`)).toBeVisible();
    expect(requests).toHaveLength(1);
  });
}

test("doesn't try to look up a product when offline", async ({ page, context }) => {
  const requests = await mockLookup(page, (route) => route.abort());
  await openScanner(page);
  await context.setOffline(true);
  await typeBarcode(page, UNLISTED);
  await expect(page.getByText("you're offline")).toBeVisible();
  await page.getByLabel("Name").fill("Dezert");
  await page.getByLabel("Energy in kcal").fill("100");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel(/^Amount in/)).toBeVisible();
  expect(requests).toEqual([]);
});

test("offers typing when the camera isn't allowed", async ({ page }) => {
  await page.addInitScript(() => {
    const getUserMedia = () => Promise.reject(new DOMException("", "NotAllowedError"));
    Object.defineProperty(Navigator.prototype, "mediaDevices", { value: { getUserMedia } });
  });
  await openScanner(page);
  await expect(page.getByRole("alert")).toContainText("isn't allowed to use the camera");
  await typeBarcode(page, "036000291453");
  await expect(page.getByText("This isn't a valid barcode.")).toBeVisible();
  await typeBarcode(page, "0 36000 29145 2");
  await expect(page.getByText("Peanut butter")).toBeVisible();
});

test("turns the camera off when leaving the screen", async ({ page }) => {
  await fakeCamera(page, "hello", "Code128");
  await openScanner(page);
  await expect.poll(() => cameraStates(page)).toEqual(["live"]);
  await page.waitForTimeout(500);
  await expect(page.getByLabel("Or type the barcode")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  expect(await cameraStates(page)).toEqual(["ended"]);
});
