import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();
const click = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).first().click();
/** Local time in Prague, in winter. */
const setTime = (page: Page, day: string, time: string) => page.clock.setFixedTime(new Date(`${day}T${time}:00+01:00`));
const week = (page: Page) => page.getByRole("list", { name: "This week" }).getByRole("button");
const card = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Monday, Wednesday and Friday at home, without pairs. */
async function setUp(page: Page, preset = "Home weights") {
  await click(page, "Set up a plan");
  await page.getByText("Gain muscle").click();
  await click(page, "Next");
  await page.getByText("Up to 2 years").click();
  await click(page, "Next");
  for (const day of ["Mon", "Wed", "Fri"]) await click(page, day);
  await click(page, "Next");
  await page.getByText(preset).click();
  await click(page, "Save place");
  await expect(page.getByRole("heading", { name: "Focus" })).toBeVisible();
  await click(page, "Next");
  await expect(page.getByRole("radio", { name: "No cardio" })).toBeChecked();
  await click(page, "Next");
  await click(page, "Use this plan");
  await expect(week(page)).toHaveCount(3);
}

/** The first exercise of each workout at home, so that tests don't depend on the whole plan. */
async function names(page: Page): Promise<string[]> {
  const found = page.getByRole("list", { name: "Exercises" }).locator(".food-name");
  await expect(found.first()).toBeVisible();
  return found.allTextContents();
}

async function doSet(page: Page, exercise: string, set: number, kg: string | null, count: string) {
  const sets = card(page, exercise);
  if (kg !== null) await sets.getByLabel(new RegExp(`^kg.*, set ${set}$`)).fill(kg);
  await sets.getByLabel(new RegExp(`^(Reps|Seconds), set ${set}$`)).fill(count);
  await sets.getByRole("checkbox", { name: `Set ${set} done` }).click();
  await expect(sets.getByRole("checkbox", { name: `Set ${set} done` })).toBeChecked();
}

test.beforeEach(async ({ page }) => {
  await setTime(page, "2027-01-04", "17:00"); // A Monday.
  await page.goto("/");
  await tab(page, "Workouts");
});

test("the plan follows the answers, and asks for what's missing", async ({ page }) => {
  await click(page, "Set up a plan");
  await expect(page.getByText("Ask a doctor first")).toBeVisible();
  await click(page, "Next");
  await expect(page.getByRole("alert")).toHaveText("Choose a goal.");
  await page.getByText("Get stronger").click();
  await click(page, "Next");
  await page.getByText("Over 2 years").click();
  await click(page, "Next");
  await click(page, "Next");
  await expect(page.getByRole("alert")).toHaveText("Choose at least one day.");
  await click(page, "Tue");
  await click(page, "Thu");
  await page.getByText("75 min").click();
  await click(page, "Next");
  await click(page, "Save place");
  await expect(page.getByRole("alert")).toContainText("Choose the closest one.");
  await page.getByText("Full gym").click();
  await expect(page.getByLabel("Name of this place")).toHaveValue("Gym");
  await click(page, "Save place");
  for (const area of ["Arms", "Glutes", "Calves"]) await page.getByLabel(area).check();
  await expect(page.getByLabel("Chest")).toBeDisabled();
  await click(page, "Next");
  await click(page, "Next");

  const answers = page.getByRole("list", { name: "Your answers" });
  await expect(answers).toContainText("Tue, Thu, 75 minutes");
  await expect(answers).toContainText("Arms, Glutes, Calves");
  const tuesday = page.getByRole("region", { name: "Tue, Full body A" });
  await expect(tuesday.getByRole("listitem").first()).toHaveText(/^Barbell squat\d × 3–6$/);

  // Going back keeps the answers, and one of them can be changed on its own.
  await answers.getByRole("button", { name: "Focus" }).click();
  await page.getByLabel("Lower back").check();
  await click(page, "Done");
  await expect(answers).toContainText("easy on lower back");
  await expect(tuesday).not.toContainText("Barbell squat");
  await click(page, "Use this plan");
  await expect(week(page)).toHaveText([/^Tue.*Full body A/, /^Thu.*Full body B/]);

  // A reload in the middle starts again, because nothing was saved.
  await page.reload();
  await expect(week(page)).toHaveCount(2);
});

test("a workout is logged set by set, and the next one builds on it", async ({ page }) => {
  await setUp(page);
  await expect(week(page).first()).toContainText("Today");
  await week(page).first().click();
  const [first, second] = (await names(page)) as [string, string];
  await click(page, "Start workout");
  await expect(card(page, first)).toContainText("First time: take a weight you could lift about 14 times");

  // Nothing is checked off without a weight.
  await card(page, first).getByRole("checkbox", { name: "Set 1 done" }).click();
  await expect(page.getByRole("alert")).toHaveText("Enter the weight first.");
  await doSet(page, first, 1, "16", "12");
  await expect(page.getByRole("timer")).toHaveText("2:00");
  await expect(page.getByText(`Next: ${first}, set 2`)).toBeVisible();
  // The other sets start with the same.
  await expect(card(page, first).getByLabel(/^kg.*, set 3$/)).toHaveValue("16");
  await expect(card(page, first).getByLabel("Reps, set 3")).toHaveValue("12");

  // Closing the app halfway loses nothing.
  await setTime(page, "2027-01-04", "17:01");
  await page.reload();
  await expect(page.getByRole("timer")).toHaveText("1:00");
  await click(page, "30 seconds more rest");
  await expect(page.getByRole("timer")).toHaveText("1:30");
  await click(page, "Skip");
  await expect(page.getByRole("timer")).toBeHidden();
  const sets = await card(page, first).getByRole("checkbox").count();
  for (let set = 2; set <= sets; set++) await doSet(page, first, set, null, "12");
  await expect(page.getByText(`Next: ${second}, set 1`)).toBeVisible();

  await setTime(page, "2027-01-04", "17:40");
  await click(page, "Finish workout");
  await expect(page.getByTestId("workout-summary")).toHaveText(`${sets} sets, 40 min`);
  await expect(page.getByRole("list", { name: "Exercises" }).getByRole("listitem")).toHaveCount(1);
  await page.goBack();
  await expect(page.getByTestId("week-done")).toHaveText("1 of 3 done");
  await expect(week(page).first()).toContainText("Done");

  // A week later, all sets reached the top of the range.
  await setTime(page, "2027-01-11", "17:00");
  await page.reload();
  await expect(page.getByTestId("week-done")).toHaveText("0 of 3 done");
  await week(page).first().click();
  await expect(page.getByRole("list", { name: "Exercises" }).getByRole("button").first()).toContainText("18 kg");
  await click(page, "Start workout");
  await expect(card(page, first)).toContainText("Time for more weight.");
  await expect(card(page, first).getByLabel(/^kg.*, set 1$/)).toHaveValue("18");

  // Its history is one tap away.
  await click(page, `About ${first}`);
  await expect(page.getByRole("listitem").filter({ hasText: "Mon 4 January" })).toContainText("16 kg × 12, 12");
  await expect(page.getByRole("link", { name: "Find a video on YouTube" })).toHaveAttribute("href", /^https:\/\/www\.youtube\.com\/results\?search_query=/);
});

test("finishing and deleting can be undone, and a past workout corrected", async ({ page }) => {
  await setUp(page);
  await week(page).first().click();
  const [first] = (await names(page)) as [string];
  await click(page, "Start workout");
  await doSet(page, first, 1, "10", "8");
  await click(page, "Finish workout");
  await click(page, "Undo");
  await expect(card(page, first).getByRole("checkbox", { name: "Set 2 done" })).toBeVisible();
  await doSet(page, first, 2, "12,5", "7");
  await click(page, "Finish workout");
  const done = page.getByRole("list", { name: "Exercises" });
  await expect(done).toContainText("10 kg × 8, 12.5 kg × 7");

  await click(page, "Edit");
  await card(page, first).getByLabel("Reps, set 1").fill("9");
  await card(page, first).getByRole("checkbox", { name: "Set 2 done" }).click();
  await click(page, "Done");
  await expect(done).toContainText("10 kg × 9");
  await expect(done).not.toContainText("12.5");

  await click(page, "Delete workout");
  await expect(page.getByTestId("week-done")).toHaveText("0 of 3 done");
  await click(page, "Undo");
  await expect(page.getByTestId("week-done")).toHaveText("1 of 3 done");
});

test("exercises are swapped for today or for good, left out, and never suggested again", async ({ page }) => {
  await setUp(page);
  await week(page).first().click();
  const [first, second, third] = (await names(page)) as [string, string, string];

  // In the plan, before starting.
  await page.getByRole("list", { name: "Exercises" }).getByRole("button", { name: first }).click();
  await click(page, "Swap for another one");
  const closest = page.getByRole("list", { name: "Closest" }).getByRole("button");
  const other = (await closest.first().locator(".food-name").textContent())!;
  await closest.first().click();
  await expect(page.getByRole("list", { name: "Exercises" }).getByRole("button").first()).toContainText(other);

  await page.getByRole("list", { name: "Exercises" }).getByRole("button", { name: second }).click();
  await click(page, "Never suggest this");
  await expect(page.getByText(`${second} won't be suggested`)).toBeVisible();
  await expect(page.getByRole("list", { name: "Exercises" })).not.toContainText(second);
  await click(page, "Undo");
  await expect(page.getByRole("list", { name: "Exercises" })).toContainText(second);

  // During the workout.
  await click(page, "Start workout");
  await card(page, third).getByRole("button", { name: "Swap" }).click();
  await expect(page.getByRole("button", { name: "Just today" })).toHaveAttribute("aria-pressed", "true");
  const today = (await closest.first().locator(".food-name").textContent())!;
  await closest.first().click();
  await expect(card(page, today)).toBeVisible();
  await expect(card(page, third)).toBeHidden();
  await click(page, `About ${other}`);
  await click(page, "Leave out today");
  await expect(card(page, other)).toBeHidden();
  await click(page, "Undo");
  await expect(card(page, other)).toBeVisible();

  await click(page, "Add exercise");
  await page.getByRole("searchbox", { name: "Search exercises" }).fill("plank");
  await page.getByRole("button", { name: /^Plank Core/ }).click();
  await expect(card(page, "Plank")).toBeVisible();
  await expect(card(page, "Plank").getByLabel("Seconds, set 1")).toBeVisible();

  // Only the swap made in the plan stays.
  await click(page, "Delete workout");
  await week(page).first().click();
  const planned = await names(page);
  expect(planned[0]).toBe(other);
  expect(planned).toContain(third);
  expect(planned).not.toContain("Plank");
});

test("each day can have its own place, and equipment changes the plan", async ({ page }) => {
  await setUp(page, "Full gym");
  await click(page, "Your plan");
  await click(page, "Places and equipment");
  await click(page, "Add another place");
  await page.getByRole("radio", { name: /^Nothing/ }).check();
  await expect(page.getByLabel("Name of this place")).toHaveValue("Home");
  await page.locator("summary", { hasText: "Free weights" }).click();
  await page.getByLabel("Dumbbells", { exact: true }).check();
  await click(page, "Save place");
  await expect(page.getByRole("alert")).toContainText("Choose the dumbbells you have");
  await page.getByRole("textbox", { name: "From" }).fill("2,5");
  await page.getByLabel("To", { exact: true }).fill("10");
  await page.getByRole("textbox", { name: "Step" }).fill("2,5");
  await click(page, "Add");
  for (const kg of ["2.5", "5", "7.5", "10"]) {
    await expect(page.getByRole("button", { name: `${kg} kg`, exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  await click(page, "Save place");
  await expect(page.getByRole("list", { name: "Places" })).toContainText("dumbbells 2.5 to 10 kg");
  await page.getByLabel("Wed").selectOption({ label: "Home" });
  await click(page, "Done");
  await expect(page.getByText("This is a new plan.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Wed, Full body B" })).toContainText("Home");
  await expect(page.getByRole("region", { name: "Wed, Full body B" })).not.toContainText(/Barbell|machine|Cable/);
  await expect(page.getByRole("region", { name: "Mon, Full body A" })).toContainText("Barbell");
  await click(page, "Use this plan");
  await expect(week(page).nth(1)).toContainText("Home");

  // A place that the plan uses can't be deleted.
  await click(page, "Your plan");
  await click(page, "Places and equipment");
  await page.getByRole("list", { name: "Places" }).getByRole("button", { name: "Home" }).click();
  await expect(page.getByText("Your plan uses this place on Wed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete place" })).toBeHidden();
});

test("a missed workout can be done later in the week, and checks off the habit", async ({ page }) => {
  await setUp(page);
  await click(page, "Add to Habits");
  await expect(page.getByLabel("Name")).toHaveValue("Workout");
  await page.getByLabel("Do it by").fill("18:00");
  await expect(page.getByText(/On your list Mon, Wed, Fri\./)).toBeVisible();
  await click(page, "Save");
  await expect(week(page)).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Add to Habits" })).toBeHidden();

  await setTime(page, "2027-01-05", "17:00"); // Tuesday.
  await page.reload();
  await expect(week(page).first()).toContainText("Missed");
  await week(page).first().click();
  const [first] = (await names(page)) as [string];
  await click(page, "Start workout");
  await doSet(page, first, 1, "10", "8");
  await click(page, "Finish workout");
  await expect(page.getByTestId("workout-summary")).toBeVisible();
  await page.goBack();
  await tab(page, "Habits");
  await click(page, "Previous day");
  const habit = page.getByRole("list", { name: "Habits" }).getByRole("checkbox", { name: "Workout" });
  await expect(habit).toBeChecked();

  // Deleting the workout takes the check with it, and undo brings both back.
  await tab(page, "Workouts");
  await week(page).first().click();
  await click(page, "Delete workout");
  await click(page, "Undo");
  await tab(page, "Habits");
  await click(page, "Previous day");
  await expect(habit).toBeChecked();

  // New training days change the habit too.
  await tab(page, "Workouts");
  await click(page, "Your plan");
  await click(page, "Days and time");
  await click(page, "Fri");
  await click(page, "Done");
  await click(page, "Use this plan");
  await expect(week(page)).toHaveCount(2);
  await tab(page, "Habits");
  await page.getByRole("list", { name: "History" }).getByRole("button", { name: /^Workout/ }).click();
  await expect(page.getByRole("heading", { name: "Workout" })).toContainText("By 18:00, Mon, Wed");
});

test("a workout without a plan", async ({ page }) => {
  await click(page, "Add workout");
  await click(page, "Start");
  await click(page, "Add exercise");
  await page.getByRole("searchbox", { name: "Search exercises" }).fill("bench press");
  await page.getByRole("button", { name: /^Barbell bench press/ }).click();
  await doSet(page, "Barbell bench press", 1, "60", "10");

  // Only one workout at a time.
  await page.goBack();
  await expect(page.getByRole("region", { name: "Workout going on" })).toContainText("1 of 3 sets done");
  await click(page, "Add workout");
  await expect(page.getByText("Finish Workout first.")).toBeVisible();
  await click(page, "Open it");
  await click(page, "Finish workout");
  await page.goBack();
  await expect(page.getByRole("list", { name: "Past workouts" })).toContainText("1 set");
  await click(page, "All exercises");
  await expect(page.getByRole("list", { name: "Done before" })).toContainText("Barbell bench press");
});

test("workouts are part of the backup", async ({ page }) => {
  await setUp(page);
  await week(page).first().click();
  const [first] = (await names(page)) as [string];
  await click(page, "Start workout");
  await doSet(page, first, 1, "10", "8");
  await click(page, "Finish workout");
  await page.goBack();
  await tab(page, "Settings");
  const download = page.waitForEvent("download");
  await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: undefined }));
  await click(page, "Export");
  const text = await readFile(await (await download).path(), "utf8");

  await page.evaluate(() => indexedDB.deleteDatabase("calor"));
  await page.goto("/settings");
  await page.getByLabel("Choose an export file").setInputFiles({ name: "calor.json", mimeType: "application/json", buffer: Buffer.from(text) });
  await expect(page.getByRole("group", { name: "Import" })).toContainText("1 workout");
  await expect(page.getByRole("group", { name: "Import" })).toContainText("Workout plan: gain muscle");
  await click(page, "Merge");
  await tab(page, "Workouts");
  await expect(page.getByTestId("week-done")).toHaveText("1 of 3 done");
});

test("food goals without strength training are pointed out once", async ({ page }) => {
  await tab(page, "Settings");
  await click(page, "Calculate from your weight");
  await page.getByText("Maintain").click();
  await page.getByText("Female").click();
  await page.getByLabel("Age").fill("41");
  await page.getByLabel("Height in cm").fill("167");
  await page.getByLabel("Weight now in kg").fill("70");
  await page.getByRole("group", { name: "Activity" }).getByRole("radio").first().check();
  await page.getByRole("group", { name: "Do you do strength training?" }).getByText("No").click();
  await click(page, "Use these goals");
  await tab(page, "Workouts");
  await click(page, "Set up a plan");
  // From the food goal.
  await expect(page.getByRole("radio", { name: /Stay fit/ })).toBeChecked();
  await page.goBack();
  await setUp(page);
  await expect(page.getByText("Your food goals were calculated without strength training.")).toBeVisible();
  await click(page, "Recalculate");
  await expect(page.getByRole("group", { name: "Do you do strength training?" }).getByLabel("Yes")).toBeChecked();
  await click(page, "Use these goals");
  await expect(week(page)).toHaveCount(3);
  await expect(page.getByText("Your food goals were calculated without strength training.")).toBeHidden();
});

test("data from before workouts is still there after the update", async ({ page }) => {
  // Version 3 of the database, on a page of this site that doesn't run the app.
  await page.route("**/empty", (route) => route.fulfill({ contentType: "text/html", body: "<title>Empty</title>" }));
  await page.goto("/empty");
  await page.evaluate(async () => {
    const run = (request: IDBOpenDBRequest) =>
      new Promise<IDBDatabase>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const deletion = indexedDB.deleteDatabase("calor");
    await new Promise((resolve, reject) => {
      deletion.onsuccess = resolve;
      deletion.onerror = reject;
    });
    const request = indexedDB.open("calor", 30);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("entries", { keyPath: "id" }).createIndex("date", "date");
      request.result.createObjectStore("userFoods", { keyPath: "id" }).createIndex("code", "code");
      request.result.createObjectStore("settings", { keyPath: "key" });
      request.result.createObjectStore("weights", { keyPath: "date" });
      request.result.createObjectStore("habits", { keyPath: "id" });
      request.result.createObjectStore("habitChecks", { keyPath: ["habitId", "date"] });
    };
    const db = await run(request);
    const time = "2027-01-03T12:00:00.000Z";
    const items: Record<string, object> = {
      entries: {
        ...{ id: "e1", date: "2027-01-04", createdAt: time, updatedAt: time, foodRef: "base:1", name: "Oběd", brand: null },
        ...{ amount: 200, per100: { kcal: 150, protein: 10, carbs: 15, fat: 5 } },
      },
      settings: { key: "goals", value: { kcal: 2400, protein: 170, carbs: 250, fat: 80 } },
      weights: { date: "2027-01-04", weightKg: 81.5, updatedAt: time },
      habits: {
        ...{ id: "h1", name: "Číst", schedule: [{ from: "2027-01-01", weekdays: [1, 2, 3, 4, 5, 6, 7], time: null }] },
        ...{ reminders: { beforeMinutes: null, atTime: false, repeatMinutes: null, maxRepeats: null }, createdAt: time, updatedAt: time },
      },
      habitChecks: { habitId: "h1", date: "2027-01-04", time: "08:00", updatedAt: time },
    };
    const transaction = db.transaction(Object.keys(items), "readwrite");
    for (const [store, item] of Object.entries(items)) transaction.objectStore(store).put(item);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    db.close();
  });

  await page.goto("/");
  await expect(page.getByTestId("goal-kcal")).toHaveText("2,100 left of 2,400");
  await tab(page, "Habits");
  await expect(page.getByRole("checkbox", { name: "Číst" })).toBeChecked();
  await tab(page, "Workouts");
  await setUp(page);
});

test("cardio is part of the plan, and changing it keeps swapped exercises", async ({ page }) => {
  await setUp(page);
  await week(page).first().click();
  const [first] = (await names(page)) as [string];
  await page.getByRole("list", { name: "Exercises" }).getByRole("button", { name: first }).click();
  await click(page, "Swap for another one");
  await page.getByRole("list", { name: "Closest" }).getByRole("button").first().click();
  const swapped = (await names(page))[0]!;
  expect(swapped).not.toBe(first);
  await page.goBack();

  await click(page, "Your plan");
  await page.getByRole("list", { name: "Your answers" }).getByRole("button", { name: /^Cardio/ }).click();
  await page.getByRole("radio", { name: /^Suggested for your goal/ }).check();
  const kind = page.getByRole("region", { name: "Cardio", exact: true });
  await expect(kind.getByLabel("Activity")).toContainText("Brisk walking");
  await expect(page.getByTestId("cardio-total")).toContainText("40 min a week.");
  await page.getByLabel("Age").fill("7");
  await click(page, "Done");
  await expect(page.getByRole("alert")).toHaveText("Enter 18 to 100, or leave it empty.");
  await page.getByLabel("Age").fill("40");
  await expect(kind).toContainText("You can talk in full sentences. About 108–126 beats a minute.");

  // A hard zone is done in intervals.
  await kind.getByLabel("How hard").selectOption({ label: "Zone 5, very hard" });
  await expect(page.getByRole("radio", { name: "Your own choice" })).toBeChecked();
  await expect(kind.getByLabel("Intervals")).toHaveValue("2");
  await kind.getByLabel("Activity").selectOption({ label: "Running" });
  while ((await kind.getByRole("button", { pressed: true }).count()) > 0) await kind.getByRole("button", { pressed: true }).first().click();
  await click(page, "Done");
  await expect(page.getByRole("alert")).toHaveText("Choose at least one day.");
  await kind.getByRole("button", { name: "Mon" }).click();
  await expect(page.getByText("On Mon, do it after the weights.")).toBeVisible();

  // Another kind can't be on the same day.
  await click(page, "Add another kind");
  const second = page.getByRole("region", { name: "Cardio 2" });
  await expect(second.getByRole("button", { name: "Mon" })).toBeDisabled();
  await second.getByRole("button", { name: "Remove" }).click();
  await click(page, "Done");

  await expect(page.getByText("This changes only your cardio.")).toBeVisible();
  await click(page, "Use this plan");
  await expect(week(page)).toHaveText([/^MonFull body A/, /^MonRunning40 min, 4 × 4 min in zone 5Today/, /^Wed/, /^Fri/]);
  await week(page).first().click();
  expect((await names(page))[0]).toBe(swapped);
});

test("cardio is logged, corrected, and needed for checking off the habit", async ({ page }) => {
  await click(page, "Set up a plan");
  await page.getByText("Lose weight").click();
  await click(page, "Next");
  await page.getByText("New, or after a long break").click();
  await click(page, "Next");
  await click(page, "Only cardio, no weights");
  await expect(page.getByRole("radio", { name: /^Suggested for your goal/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: "No cardio" })).toBeHidden();
  const kind = page.getByRole("region", { name: "Cardio", exact: true });
  for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
    const button = kind.getByRole("button", { name: day });
    const isPressed = (await button.getAttribute("aria-pressed")) === "true";
    if (isPressed !== ["Mon", "Thu"].includes(day)) await button.click();
  }
  await click(page, "Next");
  await expect(page.getByRole("list", { name: "Your answers" })).toContainText("No strength training");
  await expect(page.getByRole("list", { name: "Your answers" })).not.toContainText("Places");
  await click(page, "Use this plan");
  await expect(week(page)).toHaveText([/^MonBrisk walking30 min, zone 2Today/, /^ThuBrisk walking/]);
  await click(page, "Add to Habits");
  await click(page, "Save");

  await week(page).first().click();
  await expect(page.getByRole("heading", { name: "Zone 2, easy" })).toBeVisible();
  // Last week's Sunday is another week.
  await expect(page.getByLabel("Day")).toBeHidden();
  await page.getByLabel("Minutes").fill("");
  await click(page, "Mark as done");
  await expect(page.getByRole("alert")).toHaveText("Enter whole minutes.");
  await page.getByLabel("Minutes").fill("32");
  await page.getByText("Did something else?").click();
  await page.getByLabel("Activity").selectOption({ label: "Cycling" });
  await click(page, "Mark as done");
  await expect(page.getByTestId("week-done")).toHaveText("1 of 2 done");
  await expect(page.getByRole("list", { name: "Past workouts" })).toContainText("Cycling32 min, zone 2");

  const habit = page.getByRole("list", { name: "Habits" }).getByRole("checkbox", { name: "Workout" });
  await tab(page, "Habits");
  await expect(habit).toBeChecked();
  await click(page, "Undo");
  await expect(habit).not.toBeChecked();
  await tab(page, "Workouts");
  await expect(page.getByTestId("week-done")).toHaveText("0 of 2 done");
  await week(page).first().click();
  await click(page, "Mark as done");
  await page.getByRole("list", { name: "Past workouts" }).getByRole("button").first().click();
  await expect(page.getByTestId("workout-summary")).toHaveText("30 min, zone 2");
  await click(page, "Edit");
  await page.getByLabel("How hard").selectOption({ label: "Zone 3, moderate" });
  await click(page, "Save");
  await expect(page.getByTestId("workout-summary")).toHaveText("30 min, zone 3");
  await page.goBack();

  await setTime(page, "2027-01-07", "17:00"); // Thursday.
  await page.reload();
  await week(page).nth(1).click();
  await expect(page.getByLabel("Day")).toBeVisible();
  await click(page, "Mark as done");
  await expect(page.getByTestId("week-done")).toHaveText("2 of 2 done");

  // After a complete week, a bit more.
  await setTime(page, "2027-01-11", "17:00");
  await page.reload();
  await week(page).first().click();
  await expect(page.getByRole("complementary", { name: "A bit more" })).toContainText("That makes 70 minutes a week.");
  await click(page, "Add 5 minutes");
  await expect(page.getByLabel("Minutes")).toHaveValue("35");
  await expect(page.getByRole("complementary", { name: "A bit more" })).toBeHidden();
});

test("cardio without a plan", async ({ page }) => {
  await click(page, "Add workout");
  await click(page, "Log cardio");
  await page.getByLabel("Activity").selectOption({ label: "Swimming" });
  await page.getByLabel("Minutes").fill("45");
  await page.getByLabel("Day").selectOption({ label: "Yesterday" });
  await click(page, "Save");
  await expect(page.getByRole("list", { name: "Past workouts" })).toContainText("Swimming45 min, zone 2Yesterday");
  await page.reload();
  await page.getByRole("list", { name: "Past workouts" }).getByRole("button").click();
  await click(page, "Delete workout");
  await expect(page.getByRole("list", { name: "Past workouts" })).toBeHidden();
});
