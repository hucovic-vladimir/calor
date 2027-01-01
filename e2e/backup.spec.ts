import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { logFood, useFoods } from "./helpers.ts";

const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();

/** Everything the user would lose, read straight from the database. */
const readDatabase = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("calor");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const read = (store: string) =>
      new Promise<any[]>((resolve) => {
        const request = db.transaction(store).objectStore(store).getAll();
        request.onsuccess = () => resolve(request.result);
      });
    const settings = await read("settings");
    const result = {
      entries: await read("entries"),
      userFoods: await read("userFoods"),
      weights: await read("weights"),
      habits: await read("habits"),
      habitChecks: await read("habitChecks"),
      goals: settings.find((item) => item.key === "goals")?.value,
      goalPlan: settings.find((item) => item.key === "goalPlan")?.value ?? null,
    };
    db.close();
    return result;
  });

/** Entries, an added food with an unknown macro, and goals. */
async function fillWithData(page: Page) {
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  await page.getByRole("button", { name: "Previous day" }).click();
  await logFood(page, "zahadna", "Záhadná pomazánka", "12,5");
  await page.getByRole("button", { name: "Add food" }).click();
  await page.getByRole("button", { name: "Add manually" }).click();
  await page.getByLabel("Name").fill("Domácí guláš");
  await page.getByLabel("Energy in kcal").fill("120,5");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("list", { name: "Entries" }).getByRole("button")).toHaveCount(2);
  await tab(page, "Settings");
  await page.getByLabel("Energy in kcal").fill("2000");
  await page.getByLabel("Fat in g").fill("70,5");
  await expect.poll(async () => (await readDatabase(page)).goals?.fat).toBe(70.5);
}

/** Phones get the share sheet, computers a download. */
async function exportFile(page: Page, isMobile: boolean): Promise<{ name: string; text: string }> {
  if (!isMobile) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    const file = await download;
    return { name: file.suggestedFilename(), text: await readFile(await file.path(), "utf8") };
  }
  await page.evaluate(() => {
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      const file = data!.files![0]!;
      (window as any).shared = { name: file.name, text: await file.text() };
    };
  });
  await page.getByRole("button", { name: "Export" }).click();
  await expect(page.getByText("Last export:")).toBeVisible();
  return page.evaluate(() => (window as any).shared);
}

const chooseFile = (page: Page, text: string) =>
  page
    .getByLabel("Choose an export file")
    .setInputFiles({ name: "calor.json", mimeType: "application/json", buffer: Buffer.from(text) });

test("exporting, clearing everything and importing brings it all back", async ({ page, browser, isMobile }) => {
  await useFoods(page);
  await page.goto("/");
  await fillWithData(page);
  await expect(page.getByText("Not exported yet.")).toBeVisible();
  const before = await readDatabase(page);
  const file = await exportFile(page, isMobile);
  expect(file.name).toMatch(/^calor-\d{4}-\d\d-\d\d\.json$/);
  await expect(page.getByText("Last export:")).toBeVisible();

  const empty = await browser.newContext();
  const fresh = await empty.newPage();
  await useFoods(fresh);
  await fresh.goto("/settings");
  expect((await readDatabase(fresh)).entries).toEqual([]);
  await chooseFile(fresh, file.text);
  const panel = fresh.getByRole("group", { name: "Import" });
  await expect(panel).toContainText("3 entries, from ");
  await expect(panel).toContainText("1 added food");
  await expect(panel).toContainText("Goals: 2,000 kcal, fat 71 g");
  await panel.getByRole("button", { name: "Merge" }).click();
  await expect(fresh.getByText("Data merged")).toBeVisible();
  expect(await readDatabase(fresh)).toEqual(before);
  await expect(fresh.getByLabel("Energy in kcal")).toHaveValue("2000");
  await tab(fresh, "Food");
  await expect(fresh.getByTestId("total-kcal")).toHaveText("100 kcal");
  await empty.close();
});

test("an export includes what the goals were calculated from", async ({ page, browser, isMobile }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Calculate from your weight" }).click();
  await page.getByLabel("Recomposition").check();
  await page.getByLabel("Female").check();
  await page.getByLabel("Age").fill("41");
  await page.getByLabel("Height in cm").fill("167");
  await page.getByLabel("Weight now in kg").fill("70,5");
  await page.getByLabel("Mostly sitting").check();
  await page.getByRole("button", { name: "Use these goals" }).click();
  await expect(page.getByText("Goals updated")).toBeVisible();
  const before = await readDatabase(page);
  expect(before.goalPlan).toMatchObject({ kind: "recomposition", weightKg: 70.5 });
  expect(before.weights).toMatchObject([{ weightKg: 70.5 }]);
  const file = await exportFile(page, isMobile);

  const empty = await browser.newContext();
  const fresh = await empty.newPage();
  await fresh.goto("/settings");
  await chooseFile(fresh, file.text);
  const panel = fresh.getByRole("group", { name: "Import" });
  await expect(panel).toContainText("Recomposition");
  await expect(panel).toContainText("1 weigh-in");
  await panel.getByRole("button", { name: "Merge" }).click();
  await expect(fresh.getByText("Data merged")).toBeVisible();
  expect(await readDatabase(fresh)).toEqual(before);
  await expect(fresh.getByRole("button", { name: "Calculate from your weight" })).toContainText("Recomposition");
  await empty.close();
});

test("an export includes habits and when they were done", async ({ page, browser, isMobile }) => {
  await page.goto("/habits");
  await page.getByRole("button", { name: "Add habit" }).click();
  await page.getByLabel("Name").fill("Číst");
  await page.getByLabel("Do it by").fill("23:59");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("checkbox", { name: "Číst" }).click();
  await expect(page.getByRole("checkbox", { name: "Číst" })).toBeChecked();
  await tab(page, "Settings");
  const before = await readDatabase(page);
  expect(before.habits).toMatchObject([{ name: "Číst" }]);
  expect(before.habitChecks).toHaveLength(1);
  const file = await exportFile(page, isMobile);

  const empty = await browser.newContext();
  const fresh = await empty.newPage();
  await fresh.goto("/settings");
  await chooseFile(fresh, file.text);
  const panel = fresh.getByRole("group", { name: "Import" });
  await expect(panel).toContainText("1 habit, done 1 time");
  await expect(panel).toContainText("0 habits with their history, 0 workouts, your workout plan and places, and your goals.");
  await panel.getByRole("button", { name: "Replace" }).click();
  await expect(fresh.getByText("Data replaced")).toBeVisible();
  expect(await readDatabase(fresh)).toMatchObject({ habits: before.habits, habitChecks: before.habitChecks });
  await fresh.getByRole("button", { name: "Undo" }).click();
  await expect(fresh.getByText("Data replaced")).toBeHidden();
  expect(await readDatabase(fresh)).toMatchObject({ habits: [], habitChecks: [] });
  await empty.close();
});

test("replacing removes other data first, and can be undone", async ({ page, isMobile }) => {
  await useFoods(page);
  await page.goto("/");
  await logFood(page, "rohlik", "Rohlík tukový", "40");
  await tab(page, "Settings");
  const file = await exportFile(page, isMobile);
  await tab(page, "Food");
  await logFood(page, "jogurt", "Bílý jogurt", "100");
  await tab(page, "Settings");
  const both = await readDatabase(page);

  await chooseFile(page, file.text);
  await expect(page.getByText("Deletes what's on this device first: 2 entries, 0 added foods, 0 weigh-ins")).toBeVisible();
  await page.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByText("Data replaced")).toBeVisible();
  expect((await readDatabase(page)).entries.map((entry) => entry.name)).toEqual(["Rohlík tukový"]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Data replaced")).toBeHidden();
  expect((await readDatabase(page)).entries).toEqual(both.entries);
});

test("a damaged file or a failed import changes nothing", async ({ page, isMobile }) => {
  await useFoods(page);
  await page.goto("/");
  await fillWithData(page);
  const file = JSON.parse((await exportFile(page, isMobile)).text);
  const before = await readDatabase(page);

  await chooseFile(page, "not an export");
  await expect(page.getByRole("alert")).toHaveText("This file isn't a Calor export.");
  const damaged = structuredClone(file);
  damaged.entries[2].amount = -1;
  await chooseFile(page, JSON.stringify(damaged));
  await expect(page.getByRole("alert")).toHaveText("This file is damaged (entry 3, amount), so nothing was imported.");
  await expect(page.getByRole("group", { name: "Import" })).toBeHidden();

  // A valid file, but the device fails on the last entry, after the old data was cleared.
  file.entries.push({ ...file.entries[0], id: "fails" });
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...rest) {
      if (value?.id === "fails") throw new DOMException("Full", "QuotaExceededError");
      return put.call(this, value, ...rest);
    };
  });
  await chooseFile(page, JSON.stringify(file));
  await page.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByRole("alert")).toHaveText("The import didn't work, so nothing was changed. Try again.");
  expect(await readDatabase(page)).toEqual(before);
});

test("reminds about an export that is over 30 days old", async ({ page, isMobile }) => {
  await useFoods(page);
  await page.clock.setFixedTime(new Date("2026-12-24T12:00:00+01:00"));
  await page.goto("/settings");
  await exportFile(page, isMobile);
  await expect(page.getByText("Last export: 24 December 2026.")).toBeVisible();
  await expect(page.getByText("good time to export again")).toBeHidden();
  await page.clock.setFixedTime(new Date("2027-01-25T12:00:00+01:00"));
  await page.reload();
  await expect(page.getByText("That was 32 days ago. It's a good time to export again.")).toBeVisible();
});

test("closing the share sheet doesn't count as an export", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Share sheet only");
  await page.goto("/settings");
  await expect(page.getByText("Not exported yet.")).toBeVisible();
  await page.evaluate(() => {
    navigator.canShare = () => true;
    navigator.share = () => Promise.reject(new DOMException("Cancelled", "AbortError"));
  });
  await page.getByRole("button", { name: "Export" }).click();
  await page.waitForTimeout(200);
  await expect(page.getByText("Not exported yet.")).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
});
