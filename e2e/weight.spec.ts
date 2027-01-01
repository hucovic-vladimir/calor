import { expect, test, type Page } from "@playwright/test";
import { serializeBackup, type BackupData } from "../src/backup.ts";
import { addDays } from "../src/dates.ts";
import { dailyWeights } from "../src/goals/energy.ts";
import type { GoalPlan, LogEntry } from "../src/types.ts";
import { useFoods } from "./helpers.ts";

const START = "2026-12-28";
const plan: GoalPlan = {
  kind: "lose",
  sex: "male",
  age: 30,
  heightCm: 180,
  weightKg: 85,
  activity: 1.6,
  strengthTraining: true,
  startDay: START,
  target: { weightKg: 78, day: "2027-05-17" },
};

const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();
const setDay = (page: Page, day: string) => page.clock.setFixedTime(new Date(`${day}T12:00:00+01:00`));
const weightRow = (page: Page) => page.getByRole("button", { name: /^Weight/ });
const check = (page: Page) => page.getByRole("complementary", { name: "Goal check" });

/** Someone who follows the plan, but uses less than the formula says: 1.4 instead of 1.6 times resting energy. */
function weeksOfData(days: number, change: Partial<GoalPlan> = {}): BackupData {
  const entries = Array.from({ length: days }, (_, index): LogEntry => {
    const date = addDays(START, index);
    const time = `${date}T12:00:00.000Z`;
    const per100 = { kcal: 240, protein: 17, carbs: 25, fat: 8 };
    return { id: `e${index}`, date, createdAt: time, updatedAt: time, foodRef: "base:1", name: "Všechno jídlo", brand: null, amount: 1000, per100 };
  });
  const weights = dailyWeights(plan, 1.4, Array(days).fill(2400)).flatMap((kg, index) =>
    index % 4 === 0 ? [{ date: addDays(START, index), weightKg: Math.round(kg * 10) / 10, updatedAt: `${START}T12:00:00.000Z` }] : [],
  );
  const goals = { kcal: 2400, protein: 170, carbs: 250, fat: 80 };
  return { entries, userFoods: [], goals, goalPlan: { ...plan, ...change }, weights, habits: [], habitChecks: [], places: [], workoutPlan: null, workouts: [] };
}

/** Opens the app on that day with the data in it. */
async function openWith(page: Page, data: BackupData, day: string) {
  await useFoods(page);
  await setDay(page, day);
  await page.goto("/settings");
  await page
    .getByLabel("Choose an export file")
    .setInputFiles({ name: "calor.json", mimeType: "application/json", buffer: Buffer.from(serializeBackup(data, new Date())) });
  await page.getByRole("button", { name: "Merge" }).click();
  await expect(page.getByText("Data merged")).toBeVisible();
  await tab(page, "Food");
}

test("a weight can be logged, changed and deleted", async ({ page }) => {
  await useFoods(page);
  await setDay(page, START);
  await page.goto("/");
  await expect(page.getByTestId("total-kcal")).toBeVisible();
  // Not there for those who only count calories.
  await expect(weightRow(page)).toBeHidden();

  await page.goto("/goal-plan");
  await page.getByLabel("Maintain").check();
  await page.getByLabel("Male", { exact: true }).check();
  await page.getByLabel("Age").fill("30");
  await page.getByLabel("Height in cm").fill("180");
  await page.getByLabel("Weight now in kg").fill("85,4");
  await page.getByLabel("Mostly sitting").check();
  await page.getByLabel("No", { exact: true }).check();
  await page.getByRole("button", { name: "Use these goals" }).click();
  await expect(page.getByText("Goals updated")).toBeVisible();
  await tab(page, "Food");
  // Typed in the calculator, so it's today's weight.
  await expect(weightRow(page)).toHaveText("Weight85.4 kg");

  await weightRow(page).click();
  await expect(page.getByTestId("goal-check")).toHaveText(
    "From 25 January 2027, your weigh-ins and food log can show whether your calorie goal fits.",
  );
  await page.getByLabel("Weight in kg").fill("850");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toHaveText("Enter a number from 35 to 300 kg.");
  await page.getByLabel("Weight in kg").fill("85");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(weightRow(page)).toHaveText("Weight85 kg");

  // Another day, with a typing mistake.
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(weightRow(page)).toHaveText("WeightAdd");
  await weightRow(page).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sun 27 December");
  await page.getByLabel("Weight in kg").fill("58");
  await expect(page.getByText("That's 27 kg less than your other weigh-ins around this day. Is the number right?")).toBeVisible();
  await page.getByLabel("Weight in kg").fill("85,6");
  await expect(page.getByText("Is the number right?")).toBeHidden();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Yesterday");
  await expect(weightRow(page)).toHaveText("Weight85.6 kg");

  await weightRow(page).click();
  await page.getByRole("button", { name: "Delete weight" }).click();
  await expect(weightRow(page)).toHaveText("WeightAdd");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(weightRow(page)).toHaveText("Weight85.6 kg");
  await page.reload();
  await expect(weightRow(page)).toHaveText("Weight85.6 kg");

  // There's no weight for tomorrow yet.
  await page.getByRole("button", { name: "Next day" }).click();
  await page.getByRole("button", { name: "Next day" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Tomorrow");
  await expect(page.getByTestId("total-kcal")).toBeVisible();
  await expect(weightRow(page)).toBeHidden();
});

test("offers goals that fit what was logged, and undoes them", async ({ page }) => {
  await openWith(page, weeksOfData(42), addDays(START, 42));
  await expect(page.getByTestId("goal-kcal")).toHaveText("2,400 left of 2,400");
  await expect(check(page)).toContainText(/you use about 2,\d[05]0 kcal a day, not 2,900\./);
  const text = await check(page).innerText();
  const goal = /New goals: (\d,\d{3}) kcal instead of 2,400, with protein \d+ g, carbs \d+ g, fat \d+ g\./.exec(text)![1]!;
  expect(Number(goal.replace(",", ""))).toBeLessThan(2300);

  await check(page).getByRole("button", { name: "Update goals" }).click();
  await expect(page.getByTestId("goal-kcal")).toHaveText(`${goal} left of ${goal}`);
  await expect(check(page)).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByTestId("goal-kcal")).toHaveText("2,400 left of 2,400");
  await check(page).getByRole("button", { name: "Update goals" }).click();
  await expect(check(page)).toBeHidden();

  // The calculator remembers what was measured, and starts from the trend.
  await tab(page, "Settings");
  await page.getByRole("button", { name: "Calculate from your weight" }).click();
  await expect(page.getByLabel(/Measured from your weigh-ins/)).toBeChecked();
  await expect(page.getByLabel("Weight now in kg")).toHaveValue(/^8[34]\.?\d?$/);
  await expect(page.getByTestId("plan-goals")).toContainText(`${goal} kcal`);
  await page.getByText("How this is calculated").click();
  await expect(page.getByText("Your weigh-ins and food log show that you use")).toBeVisible();
  await page.goto("/weight");
  await expect(page.getByTestId("goal-check")).toContainText("That's close to what your goals were calculated with.");
});

test("the offer can wait for two weeks", async ({ page }) => {
  await openWith(page, weeksOfData(56), addDays(START, 42));
  await check(page).getByRole("button", { name: "Not now" }).click();
  await expect(check(page)).toBeHidden();
  await setDay(page, addDays(START, 55));
  await page.reload();
  await expect(page.getByTestId("goal-kcal")).toBeVisible();
  await expect(check(page)).toBeHidden();
  await setDay(page, addDays(START, 56));
  await page.reload();
  await expect(check(page)).toBeVisible();
});

test("shows other options when the target date doesn't fit any more", async ({ page }) => {
  await openWith(page, weeksOfData(42, { target: { weightKg: 78, day: addDays(START, 84) } }), addDays(START, 42));
  await expect(check(page)).toContainText("Your target date doesn't fit that well any more.");
  await check(page).getByRole("button", { name: "See options" }).click();
  await expect(page.getByLabel(/Measured from your weigh-ins/)).toBeChecked();
  const later = page.getByRole("button", { name: /^Use \d+ \w+ 2027$/ });
  await expect(later).toBeInViewport();
  // The same after opening the app on this screen.
  await page.reload();
  await expect(page.getByLabel(/Measured from your weigh-ins/)).toBeChecked();
  await expect(later).toBeInViewport();
  await later.click();
  await page.getByRole("button", { name: "Use these goals" }).click();
  await expect(page.getByText("Goals updated")).toBeVisible();
  await expect(page.getByTestId("goal-kcal")).toBeVisible();
  await expect(check(page)).toBeHidden();
});

test("says when the target weight is reached before its date", async ({ page }) => {
  await openWith(page, weeksOfData(42, { target: { weightKg: 84.9, day: "2027-05-17" } }), addDays(START, 42));
  const note = page.getByRole("complementary", { name: "Goal plan" });
  await expect(note).toContainText("You're at your target weight.");
  await expect(check(page)).toBeHidden();
  await note.getByRole("button", { name: "Update goals" }).click();
  await expect(page.getByLabel("Maintain")).toBeChecked();
});

test("History has the weight chart, and days with only a weight", async ({ page }) => {
  const data = weeksOfData(42);
  data.entries = data.entries.filter(({ date }) => date !== addDays(START, 40));
  await openWith(page, data, addDays(START, 41));
  await tab(page, "History");
  await expect(page.getByTestId("weight-trend")).toHaveText(/^8[34]\.?\d? kg \(−0\.\d kg\)$/);
  await page.getByRole("button", { name: "90 days" }).click();
  await expect(page.getByTestId("weight-trend")).toHaveText(/^8[34]\.?\d? kg \(−0\.[5-9] kg\)$/);
  await page.getByRole("button", { name: "7 days" }).click();
  const row = page.getByRole("list", { name: "Days" }).getByRole("button", { name: "Sat 6 February" });
  await expect(row).toContainText("No food logged");
  await expect(row).toContainText(/Weight 8[34]/);

  // Anywhere in the chart opens the nearest weigh-in, which is on the sixth of seven days.
  const chart = page.getByRole("img", { name: /Chart of your weight/ });
  const box = (await chart.boundingBox())!;
  await chart.click({ position: { x: box.width - 5, y: 60 } });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Yesterday");
  await expect(weightRow(page)).toContainText(/8[34]/);
});

test("data from before weigh-ins is still there after the update", async ({ page }) => {
  await useFoods(page);
  await setDay(page, addDays(START, 3));
  // The first version of the database, on a page of this site that doesn't run the app.
  await page.route("**/empty", (route) => route.fulfill({ contentType: "text/html", body: "<title>Empty</title>" }));
  await page.goto("/empty");
  const { entries, goals } = weeksOfData(3);
  await page.evaluate(
    async ({ entries, goals, plan }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("calor", 10);
        request.onupgradeneeded = () => {
          request.result.createObjectStore("entries", { keyPath: "id" }).createIndex("date", "date");
          request.result.createObjectStore("userFoods", { keyPath: "id" }).createIndex("code", "code");
          request.result.createObjectStore("settings", { keyPath: "key" });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const transaction = db.transaction(["entries", "settings"], "readwrite");
      for (const entry of entries) transaction.objectStore("entries").put(entry);
      transaction.objectStore("settings").put({ key: "goals", value: goals });
      transaction.objectStore("settings").put({ key: "goalPlan", value: plan });
      await new Promise((resolve) => (transaction.oncomplete = resolve));
      db.close();
    },
    { entries, goals, plan },
  );

  await page.goto("/");
  await expect(page.getByTestId("goal-kcal")).toHaveText("2,400 left of 2,400");
  await tab(page, "History");
  await expect(page.getByTestId("average-kcal")).toHaveText("2,400 kcal");
  // The weight from the calculator is the first weigh-in.
  const first = page.getByRole("list", { name: "Days" }).getByRole("button", { name: "Mon 28 December" });
  await expect(first).toContainText("Weight 85 kg");
  await tab(page, "Settings");
  await expect(page.getByText("Lose weight: 78 kg by 17 May 2027")).toBeVisible();
});
