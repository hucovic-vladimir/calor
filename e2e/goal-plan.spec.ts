import { expect, test, type Page } from "@playwright/test";
import { useFoods } from "./helpers.ts";

const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).click();
const goalFields = (page: Page) =>
  Promise.all(["Energy in kcal", "Protein in g", "Carbs in g", "Fat in g"].map((label) => page.getByLabel(label).inputValue()));

async function openCalculator(page: Page, now = "2026-12-28T12:00:00+01:00") {
  await useFoods(page);
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/settings");
  await page.getByRole("button", { name: "Calculate from your weight" }).click();
}

async function fillIn(page: Page, { weight = "85", activity = "Moderately active" } = {}) {
  await page.getByLabel("Male", { exact: true }).check();
  await page.getByLabel("Age").fill("30");
  await page.getByLabel("Height in cm").fill("180");
  await page.getByLabel("Weight now in kg").fill(weight);
  await page.getByLabel(activity).check();
}

async function aimFor(page: Page, weight: string, day: string) {
  await page.getByLabel("Target weight in kg").fill(weight);
  await page.getByLabel("Target date").fill(day);
}

const use = (page: Page) => page.getByRole("button", { name: "Use these goals" }).click();

/** Waits until they're saved, so the page can be left. */
async function useAndSave(page: Page) {
  await use(page);
  await expect(page.getByText("Goals updated")).toBeVisible();
}

test("calculates goals for losing weight, and undoes them", async ({ page }) => {
  await useFoods(page);
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00+01:00"));
  await page.goto("/settings");
  await page.getByLabel("Energy in kcal").fill("1900");
  await page.getByRole("button", { name: "Calculate from your weight" }).click();
  await fillIn(page);
  await aimFor(page, "78", "2027-05-17");
  await page.getByLabel("Yes").check();
  await expect(page.getByTestId("plan-goals")).toContainText(/2,400 kcal.*170 g.*250 g.*80 g/);
  await expect(page.getByTestId("plan-stay")).toContainText("Once you're at 78 kg, about 2,750 kcal");
  await page.getByText("How this is calculated").click();
  await expect(page.getByText("about 1,830 kcal a day at rest")).toBeVisible();
  await useAndSave(page);

  await expect(page.getByRole("button", { name: "Calculate from your weight" })).toContainText(
    "Lose weight: 78 kg by 17 May 2027",
  );
  await expect.poll(() => goalFields(page)).toEqual(["2400", "170", "250", "80"]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => goalFields(page)).toEqual(["1900", "", "", ""]);
  await expect(page.getByText("Lose weight: 78 kg")).toBeHidden();
});

test("the goals reach Today, and the form is remembered", async ({ page }) => {
  await openCalculator(page);
  await fillIn(page);
  await page.getByLabel("Maintain").check();
  await expect(page.getByLabel("Target date")).toBeHidden();
  await page.getByLabel("No", { exact: true }).check();
  await useAndSave(page);
  await tab(page, "Today");
  await expect(page.getByTestId("goal-kcal")).toHaveText("2,930 left of 2,930");

  await page.reload();
  await tab(page, "Settings");
  await page.getByRole("button", { name: "Calculate from your weight" }).click();
  await expect(page.getByLabel("Maintain")).toBeChecked();
  await expect(page.getByLabel("Weight now in kg")).toHaveValue("85");

  // After a week, the weight is probably different.
  await page.clock.setFixedTime(new Date("2027-01-10T12:00:00+01:00"));
  await page.reload();
  await expect(page.getByLabel("Height in cm")).toHaveValue("180");
  await expect(page.getByLabel("Weight now in kg")).toHaveValue("");
});

test("gaining and recomposition assume strength training", async ({ page }) => {
  await openCalculator(page);
  await fillIn(page, { weight: "75" });
  await page.getByLabel("Gain muscle").check();
  await expect(page.getByText("Do you do strength training?")).toBeHidden();
  await aimFor(page, "78", "2027-04-19");
  await expect(page.getByTestId("plan-goals")).toContainText(/3,030 kcal.*135 g/);
  await aimFor(page, "78", "2027-01-25");
  await expect(page.getByText("Over 20% mostly adds fat.")).toBeVisible();

  await page.getByLabel("Recomposition").check();
  await expect(page.getByTestId("plan-goals")).toContainText(/2,630 kcal.*150 g/);
  await expect(page.getByTestId("plan-stay")).toBeHidden();
});

test("refuses a target that's too fast, and suggests a date that works", async ({ page }) => {
  await openCalculator(page);
  await fillIn(page);
  await page.getByLabel("Yes").check();
  await aimFor(page, "78", "2027-02-22");
  await expect(page.getByText("That's too fast: 1.1% of your weight a week.")).toBeVisible();
  await expect(page.getByTestId("plan-goals")).toBeHidden();
  await use(page);
  await expect(page.getByRole("heading", { name: "Calculate goals" })).toBeVisible();

  // Slower is allowed, but still with a warning.
  await aimFor(page, "78", "2027-03-08");
  await expect(page.getByText("This is fast: 0.9% of your weight a week.")).toBeVisible();
  await expect(page.getByTestId("plan-goals")).toBeVisible();

  await page.getByRole("button", { name: "Use 21 March 2027" }).click();
  await expect(page.getByLabel("Target date")).toHaveValue("2027-03-21");
  await expect(page.getByText("This is fast")).toBeHidden();
  await use(page);
  await expect(page.getByText("Lose weight: 78 kg by 21 March 2027")).toBeVisible();
});

test("points out what's missing or wrong", async ({ page }) => {
  await openCalculator(page);
  await use(page);
  await expect(page.getByRole("alert")).toHaveCount(8);
  await expect(page.getByLabel("Female")).toBeFocused();
  await fillIn(page);
  await page.getByLabel("Age").fill("16");
  await aimFor(page, "58", "2027-06-01");
  await page.getByLabel("Yes").check();
  await use(page);
  await expect(page.getByText("This calculator is only for adults.")).toBeVisible();
  await expect(page.getByText("Below 60 kg is underweight for your height.")).toBeVisible();
  await expect(page.getByLabel("Age")).toBeFocused();
});

test("says on Today when the target date has passed", async ({ page }) => {
  await openCalculator(page);
  await fillIn(page);
  await page.getByLabel("Yes").check();
  await aimFor(page, "78", "2027-05-17");
  await useAndSave(page);
  const note = page.getByRole("complementary", { name: "Goal plan" });
  await page.clock.setFixedTime(new Date("2027-05-17T12:00:00+02:00"));
  await page.goto("/");
  await expect(page.getByTestId("goal-kcal")).toBeVisible();
  await expect(note).toBeHidden();

  await page.clock.setFixedTime(new Date("2027-05-18T12:00:00+02:00"));
  await page.reload();
  await expect(note).toContainText("Your goals were meant to reach 78 kg by 17 May 2027");
  await note.getByRole("button", { name: "Update goals" }).click();
  await expect(page.getByLabel("Maintain")).toBeChecked();
  await page.getByLabel("Weight now in kg").fill("78,5");
  await useAndSave(page);
  // Back where it was opened from.
  await expect(page.getByTestId("goal-kcal")).toHaveText("2,820 left of 2,820");
  await expect(note).toBeHidden();
});

test("the note about the target date can be dismissed", async ({ page }) => {
  await openCalculator(page);
  await fillIn(page);
  await page.getByLabel("Yes").check();
  await aimFor(page, "78", "2027-05-17");
  await useAndSave(page);
  await page.clock.setFixedTime(new Date("2027-06-01T12:00:00+02:00"));
  await page.goto("/");
  const note = page.getByRole("complementary", { name: "Goal plan" });
  await note.getByRole("button", { name: "Dismiss" }).click();
  await expect(note).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("goal-kcal")).toBeVisible();
  await expect(note).toBeHidden();
});
