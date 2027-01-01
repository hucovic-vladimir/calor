import { describe, expect, it } from "vitest";
import type { Workout, WorkoutPlan } from "../types.ts";
import { isDayComplete, setsInWeek, weekOf, weekStart } from "./week.ts";

const TODAY = "2027-01-06"; // A Wednesday.

const PLAN: WorkoutPlan = {
  answers: { goal: "gain", experience: "some", days: [], minutes: 60, focus: [], easyOn: [], pairs: false, cardio: [] },
  workouts: [1, 3, 5].map((weekday) => ({ weekday, placeId: "gym", name: `Day ${weekday}`, exercises: [] })),
  hidden: [],
  startDay: "2026-12-28",
  daysFrom: "2026-12-28",
  updatedAt: "",
};

const workout = (date: string, plannedFor: number | null, change: Partial<Workout> = {}): Workout => ({
  id: `${date} ${plannedFor}`,
  date,
  name: "Workout",
  plannedFor,
  placeId: "gym",
  startedAt: `${date}T10:00:00Z`,
  finishedAt: `${date}T11:00:00Z`,
  exercises: [],
  cardio: null,
  updatedAt: "",
  ...change,
});
const states = (workouts: Workout[], plan = PLAN, today = TODAY) => weekOf(plan, workouts, today).map(({ state }) => state);

it("starts a week on Monday", () => {
  expect(weekStart("2027-01-06")).toBe("2027-01-04");
  expect(weekStart("2027-01-04")).toBe("2027-01-04");
  expect(weekStart("2027-01-03")).toBe("2026-12-28");
});

describe("the state of planned workouts", () => {
  it("depends on the day", () => {
    expect(states([])).toEqual(["missed", "today", "later"]);
  });

  it("is done whichever day of the week it was done on", () => {
    expect(states([workout("2027-01-05", 1), workout("2027-01-06", 5)])).toEqual(["done", "today", "done"]);
  });

  it("ignores other weeks, workouts that weren't planned, and cardio", () => {
    const cardio = { activity: "running", zone: 2 as const, minutes: 30, intervals: null };
    expect(states([workout("2027-01-01", 1), workout("2027-01-04", null), workout("2027-01-04", 1, { cardio })])).toEqual(["missed", "today", "later"]);
  });

  it("shows one that isn't finished, unless another one is", () => {
    const going = workout("2027-01-06", 3, { id: "going", finishedAt: null });
    expect(states([going])).toEqual(["missed", "started", "later"]);
    expect(states([going, workout("2027-01-06", 3)])).toEqual(["missed", "done", "later"]);
  });

  it("isn't missed before the plan had these days", () => {
    expect(states([], { ...PLAN, daysFrom: TODAY })).toEqual(["before", "today", "later"]);
  });
});

it("counts only sets that were done this week", () => {
  const exercise = (done: boolean[]) => ({
    exerciseId: "bench-press",
    name: "Bench press",
    range: [8, 12] as [number, number],
    restSeconds: 90,
    sets: done.map((isDone) => ({ kg: 60, count: 10, done: isDone })),
  });
  const sets = setsInWeek([workout("2027-01-04", 1, { exercises: [exercise([true, true, false])] }), workout("2027-01-03", 1, { exercises: [exercise([true])] })], TODAY);
  expect(sets).toMatchObject({ chest: 2, triceps: 1, back: 0 });
});

it("knows when a day is complete, also if it was done later in the week", () => {
  expect(isDayComplete(PLAN, [], "2027-01-04")).toBe(false);
  expect(isDayComplete(PLAN, [workout("2027-01-05", 1)], "2027-01-04")).toBe(true);
  expect(isDayComplete(PLAN, [workout("2027-01-04", 1, { finishedAt: null })], "2027-01-04")).toBe(false);
  // Nothing is planned for a Tuesday.
  expect(isDayComplete(PLAN, [], "2027-01-05")).toBe(false);
});
