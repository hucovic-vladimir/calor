import { describe, expect, it } from "vitest";
import type { Place, PlannedExercise, WorkoutPlan } from "../types.ts";
import { DEFAULT_ANSWERS, isSame, isSameStrength, missingStep, startDraft, toAnswers, toPlan } from "./draft.ts";
import { hideExercise, isPossible, removeFromPlan, swapInPlan } from "./edit.ts";
import { PRESETS } from "./equipment.ts";
import { findExercise } from "./exercises.ts";

const place = (id: string, preset = id): Place => ({
  id,
  name: id,
  createdAt: "",
  updatedAt: "",
  ...PRESETS.find((item) => item.id === preset)!.setup,
});
const GYM = place("gym");
const planned = (exerciseId: string, paired?: true): PlannedExercise => ({
  exerciseId,
  sets: 3,
  range: [6, 12],
  restSeconds: paired ? 60 : 120,
  ...(paired && { paired }),
});
const PLAN: WorkoutPlan = {
  answers: { ...DEFAULT_ANSWERS, days: [{ weekday: 1, placeId: "gym" }, { weekday: 4, placeId: "gym" }] },
  workouts: [
    { weekday: 1, placeId: "gym", name: "A", exercises: [planned("bench-press"), planned("barbell-row")] },
    { weekday: 4, placeId: "gym", name: "B", exercises: [planned("bench-press")] },
  ],
  hidden: [],
  startDay: "2027-01-01",
  daysFrom: "2027-01-01",
  updatedAt: "",
};
const ids = ({ workouts }: WorkoutPlan) => workouts.map(({ exercises }) => exercises.map(({ exerciseId }) => exerciseId));

describe("changing a plan", () => {
  it("swaps an exercise on one day, with a range that fits the new one", () => {
    const next = swapInPlan(PLAN, 1, "bench-press", findExercise("push-up")!, GYM);
    expect(ids(next)).toEqual([["push-up", "barbell-row"], ["bench-press"]]);
    expect(next.workouts[0]!.exercises[0]).toMatchObject({ sets: 3, range: findExercise("push-up")!.range });
  });

  it("removes an exercise from one day", () => {
    expect(ids(removeFromPlan(PLAN, 1, "bench-press"))).toEqual([["barbell-row"], ["bench-press"]]);
  });

  it("replaces a hidden exercise everywhere, never by one that's there already", () => {
    const next = hideExercise(PLAN, findExercise("bench-press")!, [GYM]);
    expect(next.hidden).toEqual(["bench-press"]);
    expect(ids(next).flat()).not.toContain("bench-press");
    expect(ids(next).map((day) => day.length)).toEqual([2, 1]);
    for (const day of ids(next)) expect(new Set(day).size).toBe(day.length);
  });

  it("notices missing equipment", () => {
    expect(isPossible(PLAN, [GYM])).toBe(true);
    expect(isPossible(PLAN, [place("gym", "home")])).toBe(false);
    expect(isPossible(PLAN, [])).toBe(false);
  });
});

describe("answers", () => {
  it("start from the food goal", () => {
    const goalPlan = { kind: "maintain" } as never;
    expect(startDraft(null, goalPlan).goal).toBe("fit");
    expect(startDraft(null, null)).toMatchObject({ goal: null, experience: null, pairs: null });
    expect(startDraft(PLAN, goalPlan)).toEqual({ ...PLAN.answers, age: "", maxHeartRate: "" });
    expect(startDraft(PLAN, { kind: "maintain", age: 41 } as never).age).toBe("41");
  });

  it("are complete step by step", () => {
    const draft = startDraft(null, null);
    expect(missingStep(draft, [])).toBe("goal");
    expect(missingStep({ ...draft, goal: "fit" }, [])).toBe("experience");
    const days = [{ weekday: 2, placeId: null }];
    const filled = { ...draft, goal: "fit" as const, experience: "new" as const, minutes: 45 };
    expect(missingStep(filled, [GYM])).toBe("days");
    expect(missingStep({ ...filled, days }, [])).toBe("places");
    expect(toAnswers(filled, [GYM])).toBeNull();
    // The only place, and pairs because the time is short.
    expect(toAnswers({ ...filled, days }, [GYM])).toMatchObject({ days: [{ weekday: 2, placeId: "gym" }], pairs: true });
    expect(toAnswers({ ...filled, days, minutes: 60 }, [GYM])).toMatchObject({ pairs: false });
    // A place that was deleted.
    expect(toAnswers({ ...filled, days: [{ weekday: 2, placeId: "old" }] }, [GYM])!.days).toEqual([{ weekday: 2, placeId: "gym" }]);
  });

  it("can be only cardio, which needs no place", () => {
    const cardio = [{ activity: "running", zone: 2 as const, minutes: 30, intervals: null, weekdays: [2] }];
    const draft = { ...startDraft(null, null), goal: "fit" as const, experience: "some" as const, cardio, age: "40", maxHeartRate: "1900" };
    expect(missingStep(draft, [])).toBe("plan");
    // Without what can't be right.
    expect(toAnswers(draft, [])).toMatchObject({ days: [], cardio, age: 40 });
    expect(toAnswers(draft, [])).not.toHaveProperty("maxHeartRate");
    expect(missingStep({ ...draft, cardio: [{ ...cardio[0]!, weekdays: [] }] }, [])).toBe("cardio");
  });

  it("with other cardio lead to the same strength training", () => {
    const cardio = [{ activity: "running", zone: 2 as const, minutes: 30, intervals: null, weekdays: [2] }];
    const changed = { ...PLAN.answers, cardio };
    expect(isSameStrength(PLAN.answers, changed)).toBe(true);
    expect(isSame(PLAN.answers, changed)).toBe(false);
    // The age matters only for cardio.
    expect(isSame(PLAN.answers, { ...PLAN.answers, age: 40 })).toBe(true);
    expect(isSame(changed, { ...changed, age: 40 })).toBe(false);
  });

  it("are the same whatever the order of areas", () => {
    const one = { ...PLAN.answers, focus: ["arms", "legs"] };
    expect(isSame(one, { ...one, focus: ["legs", "arms"] })).toBe(true);
    expect(isSame(one, { ...one, minutes: 75 })).toBe(false);
  });

  it("keep the start of the plan, but count missed days only from when the days changed", () => {
    const today = "2027-02-01";
    const plan = (change: object, saved: WorkoutPlan | null = PLAN) => toPlan(saved, { ...PLAN.answers, ...change }, [], today);
    expect(plan({ minutes: 45 })).toMatchObject({ startDay: "2027-01-01", daysFrom: "2027-01-01" });
    expect(plan({ days: [{ weekday: 2, placeId: "gym" }] })).toMatchObject({ startDay: "2027-01-01", daysFrom: today });
    expect(plan({ experience: "new" })).toMatchObject({ startDay: today });
    expect(plan({}, null)).toMatchObject({ startDay: today, daysFrom: today, hidden: [] });
  });
});
