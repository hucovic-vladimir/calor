import { describe, expect, it } from "vitest";
import type { LoggedExercise, Place, Workout } from "../types.ts";
import { PRESETS } from "./equipment.ts";
import { findExercise } from "./exercises.ts";
import { bestOf, describeSets, historyOf, suggestSets } from "./progress.ts";

const place = (id: string, change: Partial<Place> = {}): Place => ({
  id,
  name: id,
  createdAt: "",
  updatedAt: "",
  ...structuredClone(PRESETS.find((item) => item.id === id)!.setup),
  ...change,
});
const GYM = place("gym");
const HOME = place("home", { dumbbells: [2, 4, 6, 8, 10] });

/** One time of doing an exercise. `null` is a set that was left out. */
function done(exerciseId: string, kg: number | null, counts: (number | null)[]): LoggedExercise {
  return {
    exerciseId,
    name: exerciseId,
    range: [8, 12],
    restSeconds: 90,
    sets: counts.map((count) => ({ kg, count, done: count !== null })),
  };
}
function suggest(exerciseId: string, history: LoggedExercise[], at: Place | undefined = GYM, range: [number, number] = [8, 12], sets = 3) {
  return suggestSets(findExercise(exerciseId)!, { sets, range }, at, history);
}

describe("the first time", () => {
  it("leaves the weight to the user", () => {
    expect(suggest("bench-press", [])).toEqual({
      kg: null,
      counts: [null, null, null],
      text: "First time: take a weight you could lift about 14 times, and stop at 12.",
    });
  });

  it("has a hint that fits bodyweight, bands and holds", () => {
    expect(suggest("push-up", [], HOME, [6, 20]).text).toContain("up to 20");
    expect(suggest("band-row", [], HOME, [10, 20]).text).toContain("band");
    expect(suggest("plank", [], HOME, [20, 60]).text).toContain("60 seconds");
  });
});

describe("the next weight", () => {
  it("is the same until all sets reach the top, with the same repetitions filled in", () => {
    expect(suggest("bench-press", [done("bench-press", 60, [12, 11, 9])])).toMatchObject({
      kg: 60,
      counts: [12, 11, 9],
      text: "Last time: 60 kg × 12, 11, 9. Try one more rep in one of the sets.",
    });
  });

  it("goes up once all sets reach the top", () => {
    const { kg, counts, text } = suggest("bench-press", [done("bench-press", 60, [12, 12, 12])]);
    expect(kg).toBe(62.5);
    expect(counts).toEqual([10, 10, 10]);
    expect(text).toContain("more weight");
  });

  it("goes up with one set left out, but not with two", () => {
    expect(suggest("bench-press", [done("bench-press", 60, [12, 12, null])]).kg).toBe(62.5);
    expect(suggest("bench-press", [done("bench-press", 60, [12, null, null])]).kg).toBe(60);
  });

  it("waits for more repetitions if the next dumbbell is far off", () => {
    const { kg, text } = suggest("dumbbell-curl", [done("dumbbell-curl", 4, [12, 12, 12])], HOME);
    expect(kg).toBe(4);
    expect(text).toContain("Your next weight is 6 kg. Get to 27 reps in every set first.");
    expect(suggest("dumbbell-curl", [done("dumbbell-curl", 4, [27, 27, 27])], HOME).kg).toBe(6);
  });

  it("goes on with repetitions when there is nothing heavier, then to a harder exercise", () => {
    const last = suggest("dumbbell-floor-press", [done("dumbbell-floor-press", 10, [12, 12, 12])], HOME);
    expect(last).toMatchObject({ kg: 10, counts: [12, 12, 12] });
    expect(last.text).toContain("nothing heavier here, so do more reps, up to 30");
    expect(last.harder).toBeUndefined();
    expect(suggest("dumbbell-floor-press", [done("dumbbell-floor-press", 10, [30, 30, 30])], HOME)).toMatchObject({
      kg: 10,
      harder: "feet-up-push-up",
    });
  });

  it("only uses plates that are there", () => {
    const plates = [{ kg: 10, count: 2 }, { kg: 5, count: 2 }, { kg: 2.5, count: 1 }];
    const garage = place("gym", { plates });
    expect(suggest("bench-press", [done("bench-press", 30, [12, 12, 12])], garage).text).toContain("next weight is 40 kg");
    expect(suggest("bench-press", [done("bench-press", 50, [12, 12, 12])], garage).text).toContain("nothing heavier");
  });

  it("goes up in the usual step on machines and cables", () => {
    expect(suggest("leg-press", [done("leg-press", 100, [12, 12, 12])]).kg).toBe(105);
    expect(suggest("lat-pulldown", [done("lat-pulldown", 50, [12, 12, 12])]).kg).toBe(52.5);
  });

  it("goes down after two bad days in a row, not after one", () => {
    const bad = done("bench-press", 60, [7, 6, 6]);
    expect(suggest("bench-press", [bad, done("bench-press", 60, [9, 9, 8])])).toMatchObject({ kg: 60 });
    expect(suggest("bench-press", [bad])).toMatchObject({ kg: 60 });
    const lower = suggest("bench-press", [bad, done("bench-press", 60, [7, 7, 6])]);
    expect(lower.kg).toBe(52.5);
    expect(lower.text).toContain("a bit lighter");
    // At another weight, the time before doesn't count.
    expect(suggest("bench-press", [bad, done("bench-press", 65, [5, 5, 5])]).kg).toBe(60);
  });

  it("is the closest one at a place without the last weight", () => {
    const { kg, counts, text } = suggest("dumbbell-row", [done("dumbbell-row", 24, [10, 10, 10])], HOME);
    expect(kg).toBe(10);
    expect(counts).toEqual([30, 30, 30]);
    expect(text).toContain("You don't have 24 kg here");
  });

  it("follows the weight of most sets", () => {
    const mixed = done("bench-press", 60, [12, 10, 9]);
    mixed.sets[0]!.kg = 50;
    expect(suggest("bench-press", [mixed])).toMatchObject({ kg: 60, counts: [10, 9, 9] });
  });

  it("fits another number of sets", () => {
    expect(suggest("bench-press", [done("bench-press", 60, [10, 9])], GYM, [8, 12], 4).counts).toEqual([10, 9, 9, 9]);
  });

  it("stays the same if the place is gone", () => {
    expect(suggestSets(findExercise("bench-press")!, { sets: 2, range: [8, 12] }, undefined, [done("bench-press", 61, [9, 9])]).kg).toBe(61);
  });
});

describe("without a weight", () => {
  it("moves on to a harder exercise at the top of the range", () => {
    expect(suggest("raised-push-up", [done("raised-push-up", null, [20, 20, 20])], HOME, [8, 20])).toMatchObject({ harder: "push-up" });
    expect(suggest("raised-push-up", [done("raised-push-up", null, [20, 20, 19])], HOME, [8, 20]).harder).toBeUndefined();
  });

  it("only moves on to what can be done there, and what the user wants", () => {
    const planks = [done("plank", null, [60, 60, 60])];
    expect(suggest("plank", planks, HOME, [20, 60])).not.toHaveProperty("harder");
    expect(suggest("plank", planks, HOME, [20, 60]).text).toContain("Now go beyond 60, up to 90 seconds");
    expect(suggest("plank", planks, GYM, [20, 60])).toMatchObject({ harder: "ab-wheel-rollout" });
    const squats = [done("pause-squat", null, [25, 25, 25])];
    const withLimits = (hidden: string[], easyOn: string[]) =>
      suggestSets(findExercise("pause-squat")!, { sets: 3, range: [10, 25] }, HOME, squats, { hidden, easyOn });
    expect(withLimits([], []).harder).toBe("assisted-pistol-squat");
    expect(withLimits(["assisted-pistol-squat"], []).harder).toBeUndefined();
    expect(withLimits([], ["knees"]).harder).toBeUndefined();
  });

  it("adds weight to pull-ups if there is a belt", () => {
    const pullUps = [done("pull-up", null, [12, 12, 12])];
    expect(suggest("pull-up", pullUps, GYM, [4, 12])).toMatchObject({ kg: 1.25, counts: [4, 4, 4] });
    expect(suggest("pull-up", pullUps, place("home", { equipment: ["pull-up-bar"] }), [4, 12]).text).toContain("Now go beyond 12");
  });

  it("asks for a stronger band", () => {
    expect(suggest("band-row", [done("band-row", null, [20, 20, 20])], HOME, [10, 20]).text).toContain("stronger band");
  });
});

describe("the history of an exercise", () => {
  const workout = (id: string, startedAt: string, exercises: LoggedExercise[], finishedAt: string | null = startedAt): Workout => ({
    id,
    date: startedAt.slice(0, 10),
    name: id,
    plannedFor: null,
    placeId: null,
    startedAt,
    finishedAt,
    exercises,
    cardio: null,
    updatedAt: startedAt,
  });

  it("has the newest first, without what wasn't done or finished", () => {
    const workouts = [
      workout("old", "2027-01-04T10:00:00Z", [done("push-up", null, [10])]),
      workout("new", "2027-01-06T10:00:00Z", [done("push-up", null, [12])]),
      workout("skipped", "2027-01-08T10:00:00Z", [done("push-up", null, [null])]),
      workout("other", "2027-01-08T11:00:00Z", [done("plank", null, [30])]),
      workout("going on", "2027-01-09T10:00:00Z", [done("push-up", null, [15])], null),
    ];
    expect(historyOf("push-up", workouts).map(({ workout }) => workout.id)).toEqual(["new", "old"]);
  });

  it("is described in short", () => {
    expect(describeSets(done("bench-press", 62.5, [10, 9, null]))).toBe("62.5 kg × 10, 9");
    expect(describeSets(done("push-up", null, [10, 9]))).toBe("10, 9");
    expect(describeSets(done("plank", null, [30, 25]))).toBe("30 s, 25 s");
  });

  it("finds the best set", () => {
    const sets = done("bench-press", 60, [10, 9]);
    sets.sets.push({ kg: 70, count: 3, done: true });
    expect(bestOf(sets)).toEqual({ kg: 60, count: 10, value: 80 });
    expect(bestOf(done("push-up", null, [10, 12]))).toEqual({ kg: null, count: 12, value: 12 });
    expect(bestOf(done("push-up", null, [null]))).toBeNull();
  });
});
