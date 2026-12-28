import { describe, expect, it } from "vitest";
import { addDays } from "../dates.ts";
import type { GoalPlan, Goals, WeighIn } from "../types.ts";
import { dailyWeights, intakeForTarget, restingKcal } from "./energy.ts";
import { currentWeight, hasReachedTarget, measure, suggestCorrection, trendAt, type Measurement } from "./measure.ts";
import { calculateGoals } from "./plan.ts";

const START = "2026-12-28";
const man: GoalPlan = {
  kind: "lose",
  sex: "male",
  age: 30,
  heightCm: 180,
  weightKg: 85,
  activity: 1.6,
  strengthTraining: true,
  startDay: START,
  target: { weightKg: 78, day: addDays(START, 140) },
};
const NO_GOALS: Goals = { kcal: null, protein: null, carbs: null, fat: null };
const weighIn = (day: number, weightKg: number): WeighIn => ({ date: addDays(START, day), weightKg, updatedAt: "" });
const after = (days: number) => addDays(START, days);

/** Someone who eats `kcal` and uses `activity` times their resting energy, without any noise. */
function person(plan: GoalPlan, { activity = 1.45, kcal = 2400, days = 42, every = 3, logs = 1 } = {}) {
  const weights = dailyWeights(plan, activity, Array(days).fill(kcal));
  return {
    today: after(days),
    weighIns: weights.flatMap((weight, day) => (day % every === 0 ? [weighIn(day, weight)] : [])),
    kcalByDay: new Map(Array.from({ length: days }, (_, day) => [after(day), kcal * logs])),
  };
}
const measurePerson = (plan: GoalPlan, { weighIns, kcalByDay, today }: ReturnType<typeof person>) =>
  measure(plan, weighIns, kcalByDay, today);
function ready(measured: Measurement) {
  if (measured.status !== "ready") throw new Error(measured.status);
  return measured;
}

describe("trendAt", () => {
  it("follows a steady loss without lagging behind", () => {
    const weighIns = Array.from({ length: 43 }, (_, day) => weighIn(day, 85 - 0.08 * day));
    // An average over as many days would be about 0.6 kg behind.
    expect(Math.abs(trendAt(weighIns, after(42))! - (85 - 0.08 * 42))).toBeLessThan(0.15);
    expect(trendAt(weighIns, after(20))).toBeCloseTo(85 - 0.08 * 20, 2);
  });

  it("evens out ups and downs", () => {
    const weighIns = Array.from({ length: 28 }, (_, day) => weighIn(day, 80 + (day % 2 ? 0.8 : -0.8)));
    expect(trendAt(weighIns, after(27))).toBeCloseTo(80, 0);
  });

  it("doesn't draw a steep line through two weigh-ins", () => {
    const weighIns = [weighIn(0, 80), weighIn(1, 81)];
    expect(trendAt(weighIns, after(6))).toBeCloseTo(80.5, 0);
  });

  it("knows nothing far away from weigh-ins", () => {
    expect(trendAt([weighIn(0, 80)], after(0))).toBe(80);
    expect(trendAt([weighIn(0, 80)], after(30))).toBeNull();
    expect(currentWeight([weighIn(0, 80)], after(7))).toBe(80);
    expect(currentWeight([weighIn(0, 80)], after(8))).toBeNull();
    // Later weigh-ins don't count for an earlier day.
    expect(currentWeight([weighIn(0, 80), weighIn(3, 90)], after(2))).toBeCloseTo(80, 6);
  });
});

describe("measure", () => {
  it("finds what someone uses", () => {
    const actual = ready(measurePerson(man, person(man, { days: 56 })));
    // 1.45 instead of 1.6 times resting energy is about 270 kcal less.
    expect(actual.expected - actual.uses).toBeGreaterThan(200);
    expect(actual.expected - actual.uses).toBeLessThan(290);
    const asExpected = ready(measurePerson(man, person(man, { activity: 1.6, days: 56 })));
    expect(Math.abs(asExpected.expected - asExpected.uses)).toBeLessThan(10);
  });

  it("agrees with the published formula of Hall & Chow", () => {
    const [ENERGY_PER_KG, SPENT_PER_KG] = [9100, 22];
    for (const activity of [1.4, 1.5, 1.6, 1.75]) {
      const uses = restingKcal(man) * activity;
      const change = 2350 - uses;
      const weighIns = Array.from({ length: 57 }, (_, day) =>
        weighIn(day, 85 + (change / SPENT_PER_KG) * (1 - Math.exp((-SPENT_PER_KG * day) / ENERGY_PER_KG))),
      );
      const kcalByDay = new Map(weighIns.map(({ date }) => [date, 2350]));
      const measured = ready(measure(man, weighIns, kcalByDay, after(56)));
      // Theirs is for the starting weight.
      const usesNow = uses + SPENT_PER_KG * (measured.weightKg - 85);
      expect(Math.abs(measured.uses - usesNow), `activity ${activity}`).toBeLessThan(100);
    }
  });

  it("is in logged calories, so always forgetting the same share is fine", () => {
    const measured = ready(measurePerson(man, person(man, { activity: 1.6, days: 56, logs: 0.85 })));
    const needed = 0.85 * 2400;
    // Eating (and logging) as before still gives the same weight change.
    const start = { ...man, weightKg: measured.weightKg };
    const kcal = intakeForTarget(start, measured.activity, measured.weightKg - 0.35, 7);
    expect(Math.abs(kcal - needed)).toBeLessThan(200);
  });

  it("says what's missing", () => {
    const all = person(man);
    const status = (change: Partial<typeof all>) => measurePerson(man, { ...all, ...change }).status;
    expect(status({})).toBe("ready");
    expect(measurePerson(man, { ...all, today: after(27) })).toEqual({ status: "tooEarly", from: after(28) });
    expect(status({ weighIns: [] })).toBe("fewWeighIns");
    expect(status({ weighIns: all.weighIns.slice(-3) })).toBe("fewWeighIns");
    expect(status({ weighIns: all.weighIns.slice(-6) })).toBe("fewWeighIns"); // Only 15 days apart.
    expect(status({ weighIns: all.weighIns.slice(0, -3) })).toBe("oldWeighIn");
    expect(status({ kcalByDay: new Map([...all.kcalByDay].filter((_, index) => index % 3 > 0)) })).toBe("fewFoodDays");
    expect(status({ kcalByDay: new Map([...all.kcalByDay].filter((_, index) => index % 5 > 0)) })).toBe("ready");
    expect(status({ kcalByDay: new Map() })).toBe("fewFoodDays");
  });

  it("notices when the log and the weights can't both be right", () => {
    // Logs a third of what they eat, at a steady weight.
    const plan: GoalPlan = { ...man, kind: "maintain", target: null };
    expect(measurePerson(plan, person(plan, { activity: 1.6, kcal: 2928, days: 56, logs: 0.35 })).status).toBe("mismatch");
  });

  it("leaves out today and days that look incomplete", () => {
    const all = person(man, { days: 56 });
    const usual = ready(measurePerson(man, all)).uses;
    const kcalByDay = new Map([...all.kcalByDay].map(([day, kcal], index) => [day, index % 7 === 3 ? 300 : kcal]));
    kcalByDay.set(all.today, 9000);
    expect(ready(measurePerson(man, { ...all, kcalByDay })).uses).toBeCloseTo(usual, 0);
  });

  it("uses only the last 8 weeks", () => {
    const all = person(man, { days: 120 });
    const measured = ready(measurePerson(man, all));
    const old = all.weighIns.map((item) => (item.date < after(60) ? { ...item, weightKg: 100 } : item));
    expect(ready(measurePerson(man, { ...all, weighIns: old })).uses).toBeCloseTo(measured.uses, 5);
  });
});

describe("suggestCorrection", () => {
  const all = person(man);
  const goals = calculateGoals(man).goals;
  const suggest = (plan: GoalPlan, data = all, current: Goals = goals) =>
    suggestCorrection(plan, current, measurePerson(plan, data), data.today);

  it("suggests goals for the same target", () => {
    const correction = suggest(man)!;
    expect(correction.plan).toMatchObject({ target: man.target, startDay: after(42), since: START, chosenActivity: 1.6 });
    expect(correction.plan.activity).toBeLessThan(1.55);
    expect(correction.result.goals.kcal).toBeLessThan(goals.kcal! - 50);
  });

  it("doesn't count the same weigh-ins twice", () => {
    const { plan } = suggest(man)!;
    const measured = ready(measurePerson(man, all));
    const again = ready(measurePerson(plan, all));
    expect(again.uses).toBeCloseTo(measured.uses, 5);
    // The new plan now expects what was measured.
    expect(again.expected).toBeCloseTo(again.uses, -1);
    expect(suggest(plan)).toBeNull();
  });

  it("only asks when it's worth it", () => {
    expect(suggest(man, person(man, { activity: 1.6 }))).toBeNull();
    expect(suggest({ ...man, startDay: after(29), since: START })).toBeNull();
    expect(suggest({ ...man, target: { weightKg: 78, day: after(56) } })).toBeNull();
    // Already changed by hand to about the same.
    const { result } = suggest(man)!;
    expect(suggest(man, all, { ...NO_GOALS, kcal: result.goals.kcal + 30 })).toBeNull();
    expect(suggest(man, all, NO_GOALS)).not.toBeNull();
  });

  it("isn't simple when a limit gets in the way", () => {
    expect(suggest(man)!.simple).toBe(true);
    const slow = suggest({ ...man, target: { weightKg: 78, day: after(75) } })!;
    expect(slow.simple).toBe(false);
    expect(slow.result.problem?.betterDay).not.toBeNull();
  });
});

describe("hasReachedTarget", () => {
  const near = [0, 7, 14, 21].map((day) => weighIn(day, 78 - day * 0.02));
  it("needs the trend, not one low weight", () => {
    expect(hasReachedTarget(man, near, after(21))).toBe(true);
    expect(hasReachedTarget(man, near.slice(0, 3), after(14))).toBe(false);
    const above = [0, 7, 14, 21].map((day) => weighIn(day, day === 21 ? 77.9 : 79.5));
    expect(hasReachedTarget(man, above, after(21))).toBe(false);
    expect(hasReachedTarget({ ...man, kind: "gain", target: { weightKg: 79, day: after(90) } }, near, after(21))).toBe(false);
    expect(hasReachedTarget({ ...man, kind: "maintain", target: null }, near, after(21))).toBe(false);
  });
});

/** Repeatable random numbers. */
function randomNumbers(seed: number) {
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  return { next, normal: () => Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next()) };
}

describe("accuracy", () => {
  // Made-up people whose activity differs from what they chose, with noisy scales,
  // uneven days, a day in ten not logged, and early water loss.
  const { next, normal } = randomNumbers(7);
  const woman: GoalPlan = { ...man, sex: "female", age: 35, heightCm: 167, weightKg: 70 };

  function typicalError(days: number, every: number) {
    const errors = { formula: 0, measured: 0 };
    let count = 0;
    while (count < 300) {
      const plan = count % 2 ? man : woman;
      const activity = Math.min(2.2, Math.max(1.25, plan.activity * (1 + 0.12 * normal())));
      const goal = restingKcal(plan) * plan.activity - 500;
      const intakes = Array.from({ length: days }, () => goal * (1 + 0.2 * normal()));
      const water = 0.5 + next();
      let noise = 0.5 * normal();
      const weighIns = dailyWeights(plan, activity, intakes).flatMap((weight, day) => {
        noise = 0.4 * noise + Math.sqrt(1 - 0.4 ** 2) * 0.5 * normal();
        const weekend = 0.0015 * weight * Math.cos((2 * Math.PI * day) / 7);
        return day % every === 0 ? [weighIn(day, weight - water * (1 - Math.exp(-day / 5)) + noise + weekend)] : [];
      });
      const kcalByDay = new Map(intakes.flatMap((kcal, day) => (next() < 0.1 ? [] : [[after(day), kcal] as const])));
      const measured = measure(plan, weighIns, kcalByDay, after(days));
      if (measured.status !== "ready") continue; // Forgot too many days.
      count++;
      const { uses, expected } = measured;
      const truth = expected + (activity - plan.activity) * restingKcal(plan);
      errors.formula += (expected - truth) ** 2;
      errors.measured += (uses - truth) ** 2;
    }
    return { formula: Math.sqrt(errors.formula / count), measured: Math.sqrt(errors.measured / count) };
  }

  it.each([
    [28, 1, 220],
    [28, 7, 260],
    [42, 1, 140],
    [42, 3, 150],
    [42, 7, 190],
    [56, 1, 110],
    [56, 3, 120],
    [56, 7, 150],
  ])("is better than the formula after %i days, weighing every %i", (days, every, limit) => {
    const { formula, measured } = typicalError(days, every);
    expect(measured).toBeLessThan(limit);
    expect(measured).toBeLessThan(formula * 0.9);
  });
});
