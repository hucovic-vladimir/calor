import { describe, expect, it } from "vitest";
import type { LoggedExercise, Place, PlannedExercise, Workout, WorkoutPlan } from "../types.ts";
import { PRESETS } from "./equipment.ts";
import { findExercise } from "./exercises.ts";
import {
  addSet,
  changeCount,
  changeKg,
  checkSet,
  countSetsDone,
  daysToLog,
  finished,
  kgLabel,
  minutesOf,
  nextSet,
  removeSet,
  startPlanned,
  swapLogged,
  toLogged,
  toWorkout,
  withoutExercise,
} from "./log.ts";

const NOW = new Date("2027-01-04T17:00:00+01:00");
const GYM: Place = { id: "gym", name: "Gym", createdAt: "", updatedAt: "", ...PRESETS[0]!.setup };

const planned = (exerciseId: string, sets: number, paired?: true): PlannedExercise => ({
  exerciseId,
  sets,
  range: [8, 12],
  restSeconds: paired ? 60 : 120,
  ...(paired && { paired }),
});
const PLAN: WorkoutPlan = {
  answers: { goal: "gain", experience: "some", days: [], minutes: 60, focus: [], easyOn: [], pairs: true, cardio: [] },
  workouts: [],
  hidden: [],
  startDay: "2027-01-04",
  daysFrom: "2027-01-04",
  updatedAt: "",
};
const start = (exercises: PlannedExercise[], workouts: Workout[] = [], plan = PLAN) =>
  startPlanned({ weekday: 1, placeId: "gym", name: "Full body", exercises }, plan, GYM, workouts, NOW);

const check = (workout: Workout, exercise: number, set: number) => checkSet(workout, { exercise, set }, true, NOW);
const values = ({ sets }: LoggedExercise) => sets.map(({ kg, count, done }) => `${kg}×${count}${done ? " done" : ""}`);

describe("starting a workout", () => {
  it("fills in the weights and repetitions of the last time", () => {
    const first = start([planned("bench-press", 3)]);
    expect(first).toMatchObject({ date: "2027-01-04", plannedFor: 1, placeId: "gym", finishedAt: null });
    expect(values(first.exercises[0]!)).toEqual(["null×null", "null×null", "null×null"]);

    let last = changeKg(first, { exercise: 0, set: 0 }, 60);
    for (const [set, count] of [10, 9, 8].entries()) last = check(changeCount(last, { exercise: 0, set }, count), 0, set);
    const next = start([planned("bench-press", 3)], [finished(last, NOW)]);
    expect(values(next.exercises[0]!)).toEqual(["60×10", "60×9", "60×8"]);
  });

  it("gives beginners two sets at first", () => {
    const beginner = { ...PLAN, answers: { ...PLAN.answers, experience: "new" as const } };
    expect(start([planned("bench-press", 4)], [], beginner).exercises[0]!.sets).toHaveLength(2);
  });

  it("keeps an exercise that this version doesn't know", () => {
    expect(toLogged(planned("from-the-future", 2), 2, GYM, [])).toMatchObject({ name: "from-the-future", sets: [{ kg: null }, { kg: null }] });
  });
});

describe("during a workout", () => {
  it("takes a new weight over to the sets that are left", () => {
    let workout = check(changeCount(changeKg(start([planned("bench-press", 3)]), { exercise: 0, set: 0 }, 50), { exercise: 0, set: 0 }, 12), 0, 0);
    workout = changeKg(workout, { exercise: 0, set: 1 }, 55);
    // The repetitions of the first set are the best guess for the others.
    expect(values(workout.exercises[0]!)).toEqual(["50×12 done", "55×12", "55×12"]);
  });

  it("starts the rest after a set, but not after the last one", () => {
    let workout = check(start([planned("bench-press", 2)]), 0, 0);
    expect(workout.restUntil).toBe("2027-01-04T16:02:00.000Z");
    workout = check(workout, 0, 1);
    expect(workout.restUntil).toBeUndefined();
    expect(nextSet(workout)).toBeUndefined();
    expect(checkSet(check(start([planned("bench-press", 2)]), 0, 0), { exercise: 0, set: 0 }, false, NOW).restUntil).toBeUndefined();
  });

  it("goes back and forth in a pair", () => {
    let workout = start([planned("bench-press", 2, true), planned("barbell-row", 3), planned("plank", 1)]);
    const order = [];
    for (let next = nextSet(workout); next; next = nextSet(workout)) {
      order.push(`${next.exercise}.${next.set}`);
      workout = check(workout, next.exercise, next.set);
    }
    expect(order).toEqual(["0.0", "1.0", "0.1", "1.1", "1.2", "2.0"]);
  });

  it("adds and removes sets, but never one that's done", () => {
    let workout = check(start([planned("bench-press", 2)]), 0, 1);
    workout = removeSet(workout, 0);
    expect(workout.exercises[0]!.sets).toEqual([{ kg: null, count: null, done: true }]);
    expect(removeSet(workout, 0).exercises[0]!.sets).toHaveLength(1);
    expect(addSet(workout, 0).exercises[0]!.sets.map(({ done }) => done)).toEqual([true, false]);
  });

  it("splits a pair when one of it goes, with a normal rest", () => {
    const pair = [planned("bench-press", 2, true), planned("barbell-row", 2), planned("plank", 1)];
    expect(withoutExercise(pair, 1)).toEqual([{ ...planned("bench-press", 2), restSeconds: 90 }, planned("plank", 1)]);
    expect(withoutExercise(pair, 0)).toEqual([{ ...planned("barbell-row", 2), restSeconds: 120 }, planned("plank", 1)]);
    expect(withoutExercise(pair, 2)).toEqual(pair.slice(0, 2));
  });

  it("keeps what was done when an exercise is swapped halfway", () => {
    const next = toLogged(planned("chest-press", 3), 3, GYM, []);
    const workout = start([planned("bench-press", 3)]);
    expect(swapLogged(workout, 0, next).exercises.map(({ exerciseId }) => exerciseId)).toEqual(["chest-press"]);
    const swapped = swapLogged(check(workout, 0, 0), 0, next).exercises;
    expect(swapped.map(({ exerciseId, sets }) => [exerciseId, sets.length])).toEqual([
      ["bench-press", 1],
      ["chest-press", 2],
    ]);
  });
});

describe("finishing a workout", () => {
  it("keeps only what was done", () => {
    const workout = check(start([planned("bench-press", 3, true), planned("barbell-row", 2)]), 0, 0);
    const result = finished({ ...workout, updatedAt: NOW.toISOString() }, new Date(NOW.getTime() + 50 * 60_000));
    expect(result.exercises).toHaveLength(1);
    expect(result.exercises[0]).toMatchObject({ exerciseId: "bench-press", sets: [{ done: true }] });
    expect(result.exercises[0]!.paired).toBeUndefined();
    expect(result.restUntil).toBeUndefined();
    expect(minutesOf(result)).toBe(50);
    expect(countSetsDone(result)).toEqual({ done: 1, of: 1 });
  });

  it("ends at the last change if it was forgotten", () => {
    const workout = { ...check(start([planned("bench-press", 1)]), 0, 0), updatedAt: "2027-01-04T16:40:00.000Z" };
    expect(finished(workout, new Date("2027-01-05T08:00:00Z")).finishedAt).toBe("2027-01-04T16:40:00.000Z");
  });
});

it("says what the weight is for", () => {
  const label = (id: string, place = GYM) => kgLabel(findExercise(id), place, []);
  expect(label("bench-press")).toBe("kg with bar");
  expect(label("dumbbell-curl")).toBe("kg each");
  expect(label("leg-press")).toBe("kg");
  expect(label("push-up")).toBeNull();
  expect(label("pull-up")).toBe("kg added");
  expect(label("pull-up", { ...GYM, equipment: ["pull-up-bar"] })).toBeNull();
});

describe("cardio", () => {
  const now = new Date(2027, 0, 6, 18, 0);
  const run = { activity: "running", zone: 2 as const, minutes: 30, intervals: null };

  it("is logged when it's over", () => {
    expect(toWorkout(run, 3, "2027-01-06", now)).toMatchObject({
      ...{ name: "Running", date: "2027-01-06", plannedFor: 3, cardio: run, exercises: [] },
      ...{ startedAt: new Date(2027, 0, 6, 17, 30).toISOString(), finishedAt: now.toISOString() },
    });
    expect(toWorkout(run, null, "2027-01-05", now)).toMatchObject({ date: "2027-01-05", finishedAt: new Date(2027, 0, 5, 18, 0).toISOString() });
    expect(minutesOf(toWorkout(run, null, "2027-01-05", now))).toBe(30);
  });

  it("can be logged for yesterday, but planned cardio only in its week", () => {
    expect(daysToLog(true, "2027-01-06")).toEqual(["2027-01-06", "2027-01-05"]);
    expect(daysToLog(true, "2027-01-04")).toEqual(["2027-01-04"]);
    expect(daysToLog(false, "2027-01-04")).toEqual(["2027-01-04", "2027-01-03"]);
  });
});
