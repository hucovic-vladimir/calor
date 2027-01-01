import { describe, expect, it } from "vitest";
import { ALL_EQUIPMENT, BARS, plateSums, PRESETS, range } from "./equipment.ts";
import { EXERCISES, findExercise } from "./exercises.ts";

describe("the exercise list", () => {
  it("has unique ids and names", () => {
    expect(new Set(EXERCISES.map(({ id }) => id)).size).toBe(EXERCISES.length);
    expect(new Set(EXERCISES.map(({ name }) => name)).size).toBe(EXERCISES.length);
  });

  it("is complete", () => {
    for (const { id, steps, muscles, helpers, needs, harder, range, usefulKg, load } of EXERCISES) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(steps.length, id).toBeGreaterThanOrEqual(3);
      for (const step of steps) expect(step, id).toMatch(/^[A-Z].*\.$/);
      expect(muscles.length, id).toBeGreaterThan(0);
      expect(muscles.filter((muscle) => helpers.includes(muscle)), id).toEqual([]);
      expect(needs.length, id).toBeGreaterThan(0);
      for (const item of needs.flat()) expect(ALL_EQUIPMENT, id).toContain(item);
      if (harder) expect(findExercise(harder), `${id} → ${harder}`).toBeDefined();
      if (range) expect(range[0], id).toBeLessThan(range[1]);
      // Without a weight, the goal's usual range doesn't say how hard it is.
      if (load === "body" || load === "body-plus") expect(range, id).toBeDefined();
      if (usefulKg) expect(["body", "band"], id).not.toContain(load);
    }
  });

  it("never gets easier in a circle", () => {
    for (const exercise of EXERCISES) {
      const seen = new Set([exercise]);
      for (let next = exercise.harder && findExercise(exercise.harder); next; next = next.harder && findExercise(next.harder)) {
        expect(seen.has(next), exercise.id).toBe(false);
        seen.add(next);
      }
    }
  });

  it("needs the weights that it's loaded with", () => {
    const needed = { pair: "dumbbells", single: "dumbbells", kettlebell: "kettlebells", "kettlebell-pair": "kettlebells", plate: "plates", barbell: "barbell", "ez-bar": "ez-bar", "trap-bar": "trap-bar", band: "bands" };
    for (const { id, load, needs } of EXERCISES) {
      const item = needed[load as keyof typeof needed];
      if (item) for (const set of needs) expect(set.some((needed) => needed.endsWith(item)), `${id}: ${set.join()}`).toBe(true);
      if (load in BARS) for (const set of needs) expect(set, id).toContain("plates");
    }
  });
});

describe("weights on a bar", () => {
  it("are the same on both sides", () => {
    expect(plateSums([{ kg: 5, count: 2 }, { kg: 2.5, count: 2 }], 20)).toEqual([20, 25, 30, 35]);
    // A single plate can't be used.
    expect(plateSums([{ kg: 5, count: 3 }, { kg: 10, count: 1 }], 20)).toEqual([20, 30]);
  });

  it("are exact with small plates", () => {
    expect(plateSums([{ kg: 1.25, count: 4 }, { kg: 0.5, count: 2 }], 20)).toEqual([20, 21, 22.5, 23.5, 25, 26]);
  });

  it("can hang on a belt one by one", () => {
    expect(plateSums([{ kg: 5, count: 1 }, { kg: 2.5, count: 1 }], null)).toEqual([0, 2.5, 5, 7.5]);
  });

  it("go up in small steps in a gym", () => {
    const { plates } = PRESETS[0]!.setup;
    const weights = plateSums(plates, 20);
    for (let index = 1; weights[index]! <= 200; index++) expect(weights[index]! - weights[index - 1]!).toBeLessThanOrEqual(2.5);
  });
});

it("lists every weight of an adjustable dumbbell", () => {
  expect(range(2, 10, 2)).toEqual([2, 4, 6, 8, 10]);
  expect(range(2.5, 5, 1.25)).toEqual([2.5, 3.75, 5]);
  expect(range(5, 4, 1)).toEqual([]);
});
