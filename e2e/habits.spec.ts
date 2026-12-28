import { expect, test, type Page } from "@playwright/test";

const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();
/** Local time in Prague, in winter. */
const setTime = (page: Page, day: string, time: string) => page.clock.setFixedTime(new Date(`${day}T${time}:00+01:00`));
const habit = (page: Page, name: string) => page.getByRole("list", { name: "Habits" }).getByRole("checkbox", { name });
const card = (page: Page, name: string) => page.getByRole("list", { name: "History" }).getByRole("button", { name });
const done = (page: Page) => page.getByTestId("habits-done");

/** Waits for the check mark, which only shows once it's saved. */
async function checkOff(page: Page, name: string) {
  await habit(page, name).click();
  await expect(habit(page, name)).toBeChecked();
}

async function addHabit(page: Page, name: string, time: string, days?: string[]) {
  await page.getByRole("button", { name: "Add habit" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Do it by").fill(time);
  if (days) {
    await page.getByRole("button", { name: "Advanced" }).click();
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
      if (!days.includes(day)) await page.getByRole("button", { name: day }).click();
    }
  }
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Add habit" })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await setTime(page, "2026-12-28", "07:42"); // A Monday.
  await page.goto("/");
  await tab(page, "Habits");
});

test("habits are checked off on time or late, and unchecked with undo", async ({ page }) => {
  await expect(page.getByText("No habits yet.")).toBeVisible();
  await addHabit(page, "Read", "21:30");
  await addHabit(page, "Vitamins", "08:00");
  await addHabit(page, "Stretch", "");
  await expect(page.getByRole("list", { name: "Habits" }).getByRole("checkbox")).toHaveText([
    "VitaminsBy 08:00",
    "ReadBy 21:30",
    "StretchAny time today",
  ]);
  await expect(done(page)).toHaveText("0 of 3 done");

  await checkOff(page, "Vitamins");
  await expect(habit(page, "Vitamins")).toHaveText("VitaminsDone at 07:42");
  await expect(done(page)).toHaveText("1 of 3 done");
  await expect(card(page, "Vitamins")).toContainText("Last 30 days: 1 of 1 done, 1 on time");
  await expect(card(page, "Read")).toContainText("Last 30 days: none over yet");

  await setTime(page, "2026-12-28", "22:10");
  await page.reload();
  await expect(habit(page, "Read")).toHaveText("ReadOverdue since 21:30");
  await checkOff(page, "Read");
  await expect(habit(page, "Read")).toHaveText("ReadDone at 22:10, late");
  await expect(card(page, "Read")).toContainText("Last 30 days: 1 of 1 done, 0 on time");

  // Tapping again by accident would lose the time.
  await habit(page, "Vitamins").click();
  await expect(habit(page, "Vitamins")).not.toBeChecked();
  await expect(habit(page, "Vitamins")).toHaveText("VitaminsOverdue since 08:00");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(habit(page, "Vitamins")).toHaveText("VitaminsDone at 07:42");
  await page.reload();
  await expect(done(page)).toHaveText("2 of 3 done");
});

test("a new day starts empty, and a forgotten day can be corrected", async ({ page }) => {
  await addHabit(page, "Read", "21:30");
  await checkOff(page, "Read");
  await setTime(page, "2026-12-30", "09:00");
  await page.reload();
  await expect(habit(page, "Read")).not.toBeChecked();
  await expect(card(page, "Read")).toContainText("Last 30 days: 1 of 2 done, 1 on time");
  // Nothing can be checked off ahead of time.
  await expect(page.getByRole("button", { name: "Next day" })).toBeHidden();

  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByRole("heading", { name: "Yesterday" })).toBeVisible();
  await expect(habit(page, "Read")).toHaveText("ReadMissed");
  await checkOff(page, "Read");
  // The app can't know when it was done.
  await expect(habit(page, "Read")).toHaveText("ReadDone");
  await expect(card(page, "Read")).toContainText("Last 30 days: 2 of 2 done, 1 on time");
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(habit(page, "Read")).toHaveText("ReadDone at 07:42");
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByText("No habits on this day.")).toBeVisible();
  await tab(page, "Habits");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
});

test("a habit is only due on its days, and shows its history", async ({ page }) => {
  await addHabit(page, "Gym", "18:00", ["Mon", "Wed", "Fri"]);
  await checkOff(page, "Gym");
  await setTime(page, "2027-01-02", "12:00"); // Saturday, after a missed Wednesday and Friday.
  await page.reload();
  await expect(page.getByText("No habits on this day.")).toBeVisible();
  await expect(card(page, "Gym")).toContainText("Last 30 days: 1 of 3 done, 1 on time");

  await card(page, "Gym").click();
  await expect(page.getByRole("heading", { name: "Gym" })).toContainText("By 18:00, Mon, Wed, Fri");
  const days = page.getByRole("list", { name: "Days" }).getByRole("button");
  await expect(days).toHaveText(["Fri 1 JanuaryMissed", "Wed 30 DecemberMissed", "Mon 28 DecemberDone at 07:42"]);
  await days.nth(1).click();
  await expect(page.getByRole("heading", { name: "Wed 30 December" })).toBeVisible();
  await checkOff(page, "Gym");
  await expect(card(page, "Gym")).toContainText("2 of 3 done");
});

test("changing a habit leaves past days alone", async ({ page }) => {
  await addHabit(page, "Read", "21:30");
  await checkOff(page, "Read");
  await setTime(page, "2026-12-29", "09:00"); // Tuesday.
  await page.reload();
  await page.getByRole("button", { name: "Open Read" }).click();
  await page.getByRole("button", { name: "Edit habit" }).click();
  await page.getByLabel("Name").fill("Read a book");
  await page.getByLabel("Do it by").fill("07:00");
  await page.getByRole("button", { name: "Advanced" }).click();
  await page.getByRole("button", { name: "Mon" }).click();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("heading", { name: "Read a book" })).toContainText("By 07:00, Tue, Wed, Thu, Fri, Sat, Sun");
  // Monday is off from now on, and 07:42 would be late with the new time.
  await expect(page.getByRole("list", { name: "Days" }).getByRole("button")).toHaveText([
    "TodayOverdue since 07:00",
    "Mon 28 DecemberDone at 07:42",
  ]);
  await expect(page.getByText("Last 30 days:")).toHaveText("Last 30 days: 1 of 1 done, 1 on time");
});

test("deleting a habit takes its history with it, and can be undone", async ({ page }) => {
  await addHabit(page, "Read", "21:30");
  await addHabit(page, "Gym", "18:00");
  await checkOff(page, "Read");
  await checkOff(page, "Gym");
  await expect(done(page)).toHaveText("2 of 2 done");
  await page.getByRole("button", { name: "Open Read" }).click();
  await page.getByRole("button", { name: "Edit habit" }).click();
  await page.getByRole("button", { name: "Delete habit and its history" }).click();
  await expect(done(page)).toHaveText("1 of 1 done");
  await expect(card(page, "Read")).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(done(page)).toHaveText("2 of 2 done");
  await expect(habit(page, "Read")).toHaveText("ReadDone at 07:42");
});

test("the form says what's missing, on the right tab", async ({ page }) => {
  await page.getByRole("button", { name: "Add habit" }).click();
  await expect(page.getByText(/^Without a time, you can do it any time that day.* On your list every day\.$/)).toBeVisible();
  await page.getByRole("button", { name: "Advanced" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toHaveText("Enter a name.");
  await page.getByLabel("Name").fill("  Číst  ");
  await page.getByRole("button", { name: "Advanced" }).click();
  for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) await page.getByRole("button", { name: day }).click();
  await page.getByRole("button", { name: "Habit", exact: true }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toHaveText("Choose at least one day.");
  await page.getByRole("button", { name: "Sat" }).click();
  await page.getByRole("button", { name: "Sun" }).click();
  await page.getByRole("button", { name: "Habit", exact: true }).click();
  // What was typed is still there.
  await expect(page.getByLabel("Name")).toHaveValue("  Číst  ");
  await expect(page.getByText("On your list weekends.")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("No habits on this day.")).toBeVisible();
  await expect(card(page, "Číst")).toBeVisible();
});

test("the back gesture returns to the list, and food stays on its own tab", async ({ page }) => {
  await addHabit(page, "Read", "21:30");
  await page.getByRole("button", { name: "Open Read" }).click();
  await page.goBack();
  await expect(habit(page, "Read")).toBeVisible();
  await tab(page, "Food");
  await expect(page.getByTestId("total-kcal")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add food" })).toBeVisible();
});
