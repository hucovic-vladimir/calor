import { describe, expect, it } from "vitest";
import { EVERY_DAY } from "../habits/habits.ts";
import type { Place, PlanAnswers } from "../types.ts";
import {
  ACTIVITIES,
  heartRange,
  intervalMinutes,
  INTERVALS,
  maxHeartRate,
  sortActivities,
  suggestCardio,
  suggestDays,
  suggestShortCardio,
  weeklyMinutes,
  withMoreMinutes,
  withZone,
} from "./cardio.ts";
import { ALL_EQUIPMENT, PRESETS } from "./equipment.ts";

const place = (equipment: string[]): Place => ({
  ...{ id: "p", name: "p", createdAt: "", updatedAt: "" },
  ...PRESETS.find(({ id }) => id === "nothing")!.setup,
  equipment,
});
const situation = { goal: "gain" as PlanAnswers["goal"], experience: "some" as const, easyOn: [] as string[], strengthDays: [1, 3, 5], places: [place([])] };
const GOALS = ["lose", "gain", "recomposition", "strength", "fit"] as const;

it("only names equipment that exists", () => {
  for (const { needs } of ACTIVITIES) for (const id of needs ?? []) expect(ALL_EQUIPMENT).toContain(id);
  expect(new Set(ACTIVITIES.map(({ id }) => id)).size).toBe(ACTIVITIES.length);
});

describe("heart rate", () => {
  it("is estimated from the age, unless the user knows their highest", () => {
    expect(maxHeartRate({ age: 40 })).toBe(180);
    expect(maxHeartRate({ age: 40, maxHeartRate: 192 })).toBe(192);
    expect(maxHeartRate({})).toBeNull();
  });

  it("has a range for each zone", () => {
    expect(heartRange(2, { age: 40 })).toEqual([108, 126]);
    expect(heartRange(5, { maxHeartRate: 190 })).toEqual([171, 190]);
    expect(heartRange(2, {})).toBeNull();
  });
});

describe("intervals", () => {
  it("count warming up, the easy parts and cooling down", () => {
    expect(intervalMinutes({ count: 4, workMinutes: 4, restMinutes: 3 })).toBe(10 + 16 + 9 + 5);
  });

  it("come and go with the zone", () => {
    const kind = { activity: "running", zone: 2 as const, minutes: 45, intervals: null };
    const hard = withZone(kind, 5);
    expect(hard).toMatchObject({ zone: 5, intervals: INTERVALS[5].at(-1), minutes: 40 });
    expect(withZone(hard, 3)).toMatchObject({ zone: 3, intervals: null, minutes: 30 });
    // The time stays if it's still a steady pace.
    expect(withZone(kind, 3)).toMatchObject({ zone: 3, minutes: 45 });
  });
});

describe("suggested cardio", () => {
  it("fits the goal", () => {
    const total = (goal: PlanAnswers["goal"]) => weeklyMinutes(suggestCardio({ ...situation, goal }));
    expect(GOALS.map(total)).toEqual([90, 40, 60, 40, 150]);
    expect(weeklyMinutes(suggestShortCardio(situation))).toBe(40);
  });

  it("never puts two kinds on one day, and keeps a day off if it can", () => {
    for (const goal of GOALS)
      for (const strengthDays of [[], [1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5, 6], [1, 2, 3, 4, 5, 6]]) {
        const days = suggestCardio({ ...situation, goal, strengthDays }).flatMap(({ weekdays }) => weekdays);
        expect(new Set(days).size).toBe(days.length);
        expect(new Set([...days, ...strengthDays]).size, `${goal} ${strengthDays}`).toBeLessThan(7);
      }
  });

  it("uses what is there, and goes easy where the user wants", () => {
    const activity = (change: Partial<typeof situation>) => suggestCardio({ ...situation, ...change })[0]!.activity;
    expect(activity({})).toBe("walking");
    expect(activity({ places: [place(["exercise-bike"])] })).toBe("cycling");
    expect(suggestShortCardio(situation)[0]!.activity).toBe("running");
    expect(suggestShortCardio({ ...situation, easyOn: ["knees"] })[0]!.activity).toBe("cycling");
    expect(activity({ places: [place(["rower"])], easyOn: ["lowerBack"] })).toBe("walking");
  });
});

describe("suggested days", () => {
  it("are free ones first, spread over the week", () => {
    expect(suggestDays(2, [1, 3, 5], [])).toHaveLength(2);
    for (const weekday of suggestDays(2, [1, 3, 5], [])) expect([2, 4, 6, 7]).toContain(weekday);
    const [first, second, third] = suggestDays(3, [], []);
    expect(Math.min(second! - first!, third! - second!, first! + 7 - third!)).toBe(2);
  });

  it("are shared with strength training when nothing else is left", () => {
    expect(suggestDays(1, [1, 2, 3, 4, 5, 6], [])).not.toContain(7);
    expect(suggestDays(2, [], [1, 2, 3, 4, 5, 6])).toEqual([7]);
    expect(suggestDays(1, [], EVERY_DAY)).toEqual([]);
  });
});

it("lists what the user has first, and what is hard on their joints last", () => {
  const ids = sortActivities({ places: [place(["rower"])], easyOn: ["knees"] }).map(({ id }) => id);
  expect(ids).toHaveLength(ACTIVITIES.length);
  expect(ids.indexOf("rowing")).toBeLessThan(ids.indexOf("cycling"));
  expect(ids.indexOf("running")).toBeGreaterThan(ids.indexOf("cycling"));
});

it("adds minutes only to easy cardio, up to 150 a week", () => {
  const easy = { activity: "walking", zone: 2 as const, minutes: 30, intervals: null, weekdays: [2, 4, 6] };
  const hard = { ...withZone({ ...easy }, 5), weekdays: [7] };
  expect(withMoreMinutes([easy, hard])).toEqual([{ ...easy, minutes: 35 }, hard]);
  expect(withMoreMinutes([hard])).toBeNull();
  expect(withMoreMinutes([{ ...easy, minutes: 50 }])).toBeNull();
});
