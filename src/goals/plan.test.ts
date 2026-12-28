import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "../dates.ts";
import type { GoalPlan } from "../types.ts";
import { parsePlanFields, type PlanFields } from "./plan-input.ts";
import { ACTIVITIES, calculateGoals, describePlan, isUsable, MIN_KCAL } from "./plan.ts";

const TODAY = "2026-12-28";
const man: GoalPlan = {
  kind: "lose",
  sex: "male",
  age: 30,
  heightCm: 180,
  weightKg: 85,
  activity: 1.6,
  strengthTraining: true,
  startDay: TODAY,
  target: { weightKg: 78, day: addDays(TODAY, 140) },
};
const woman: GoalPlan = { ...man, sex: "female", heightCm: 167, weightKg: 70 };
const aim = (plan: GoalPlan, weightKg: number, days: number): GoalPlan => ({
  ...plan,
  target: { weightKg, day: addDays(TODAY, days) },
});

describe("calculateGoals", () => {
  it("works out the example", () => {
    const result = calculateGoals(man);
    expect(result.goals).toEqual({ kcal: 2400, protein: 170, carbs: 250, fat: 80 });
    expect(result.resting).toBe(1830);
    expect(result.maintenance).toBe(2928);
    expect(result.stay).toBeCloseTo(2745, -1);
    expect(result.problem).toBeNull();
  });

  it("needs less protein without strength training", () => {
    expect(calculateGoals({ ...man, strengthTraining: false }).goals.protein).toBe(120);
    const maintain: GoalPlan = { ...man, kind: "maintain", target: null };
    expect(calculateGoals(maintain).goals).toMatchObject({ kcal: 2930, protein: 120 });
    expect(calculateGoals({ ...maintain, strengthTraining: false }).goals.protein).toBe(85);
  });

  it("caps protein at the weight of BMI 30", () => {
    const heavy = calculateGoals({ ...man, kind: "recomposition", target: null, weightKg: 150 });
    expect(heavy.goals.protein).toBe(195); // 2 g for 97.2 kg
  });

  it("caps protein at 35% of the calories, so there is room for carbs", () => {
    const heavy = { ...woman, age: 80, heightCm: 170, weightKg: 92, activity: 1.4 };
    expect(calculateGoals(aim(heavy, 85.6, 90)).goals).toEqual({ kcal: 1210, protein: 105, carbs: 110, fat: 40 });
  });

  it("stays slightly under maintenance for recomposition, but not under the minimum", () => {
    expect(calculateGoals({ ...man, kind: "recomposition", target: null }).goals.kcal).toBe(2780);
    const small: GoalPlan = { ...woman, kind: "recomposition", target: null, age: 70, heightCm: 150, weightKg: 45, activity: 1.4 };
    // Maintenance is about 1,230.
    expect(calculateGoals(small).goals.kcal).toBe(1200);
  });

  it("warns about losing over 0.7% a week, and suggests a slower date", () => {
    const result = calculateGoals(aim(man, 78, 70));
    expect(result.weeklyChange).toBeCloseTo(0.0082, 4);
    expect(result.problem?.kind).toBe("fast");
    expect(isUsable(result)).toBe(true);
    const better = result.problem!.betterDay!;
    expect(daysBetween(TODAY, better)).toBe(83); // 8.24% of the weight, at 0.7% a week
    expect(calculateGoals({ ...man, target: { weightKg: 78, day: better } }).problem).toBeNull();
  });

  it("refuses to lose over 1% a week", () => {
    const result = calculateGoals(aim(man, 75, 56));
    expect(result.problem?.kind).toBe("tooFast");
    expect(isUsable(result)).toBe(false);
  });

  it("refuses to go under the minimum calories", () => {
    const small = { ...woman, age: 45, heightCm: 160, weightKg: 62, activity: 1.4 };
    const result = calculateGoals(aim(small, 56, 100));
    expect(result.problem?.kind).toBe("tooLittle");
    const better = result.problem!.betterDay!;
    const later = calculateGoals({ ...small, target: { weightKg: 56, day: better } });
    expect(later.problem).toBeNull();
    expect(later.goals.kcal).toBe(MIN_KCAL.female);
    // One day earlier is still too little.
    expect(calculateGoals({ ...small, target: { weightKg: 56, day: addDays(better, -1) } }).problem).not.toBeNull();
  });

  it("says so when no date works", () => {
    const tiny = { ...woman, age: 80, heightCm: 150, weightKg: 48, activity: 1.4 };
    expect(calculateGoals(aim(tiny, 43, 300)).problem).toEqual({ kind: "tooLittle", betterDay: null });
  });

  it("refuses to gain with over 20% extra", () => {
    const slim: GoalPlan = { ...man, kind: "gain", weightKg: 75 };
    const slow = calculateGoals(aim(slim, 78, 112));
    expect(slow.problem).toBeNull();
    expect(slow.surplus).toBeCloseTo(0.1, 1);
    expect(slow.goals.protein).toBe(135);
    const fast = calculateGoals(aim(slim, 78, 40));
    expect(fast.problem?.kind).toBe("tooMuch");
    expect(calculateGoals({ ...slim, target: { weightKg: 78, day: fast.problem!.betterDay! } }).problem).toBeNull();
  });

  it("gives sensible goals for everyone it accepts", () => {
    let checked = 0;
    for (const sex of ["female", "male"] as const)
      for (const age of [18, 45, 80])
        for (const heightCm of [145, 170, 200])
          for (const bmi of [19, 24, 32, 45])
            for (const { value: activity } of ACTIVITIES)
              for (const kind of ["lose", "gain", "recomposition", "maintain"] as const) {
                const weightKg = Math.round(bmi * (heightCm / 100) ** 2);
                const change = kind === "lose" ? 0.93 : 1.05;
                const day = addDays(TODAY, 90);
                const target = kind === "lose" || kind === "gain" ? { weightKg: weightKg * change, day } : null;
                const plan: GoalPlan = { kind, sex, age, heightCm, weightKg, activity, strengthTraining: true, startDay: TODAY, target };
                const result = calculateGoals(plan);
                if (!isUsable(result)) continue;
                checked++;
                const { kcal, protein, carbs, fat } = result.goals;
                const where = JSON.stringify({ plan, goals: result.goals });
                expect(Math.abs(4 * protein + 4 * carbs + 9 * fat - kcal), where).toBeLessThanOrEqual(10);
                expect(carbs, where).toBeGreaterThanOrEqual((0.3 * kcal) / 4);
                // The EU minimum, unless there are too few calories for it.
                const minimum = Math.min(0.83 * Math.min(weightKg, 30 * (heightCm / 100) ** 2), (0.35 * kcal) / 4);
                expect(protein, where).toBeGreaterThanOrEqual(minimum - 2.5);
                if (kind === "lose") expect(kcal, where).toBeGreaterThanOrEqual(MIN_KCAL[sex]);
              }
    expect(checked).toBeGreaterThan(800);
  });

  it("describes a plan", () => {
    expect(describePlan(man)).toBe("Lose weight: 78 kg by 17 May 2027");
    expect(describePlan({ ...man, kind: "maintain", target: null })).toBe("Maintain");
  });
});

describe("parsePlanFields", () => {
  const fields: PlanFields = {
    kind: "lose",
    sex: "male",
    age: "30",
    height: "180",
    weight: "85,0",
    activity: 1.6,
    strengthTraining: true,
    targetWeight: "78",
    targetDay: "2027-05-17",
  };
  const errorsOf = (change: Partial<PlanFields>) => {
    const result = parsePlanFields({ ...fields, ...change }, TODAY);
    return "errors" in result ? result.errors : {};
  };

  it("reads a complete form", () => {
    expect(parsePlanFields(fields, TODAY)).toEqual({ plan: man });
  });

  it("asks for everything that's missing", () => {
    const empty = { sex: null, age: "", height: "", weight: "", activity: null, strengthTraining: null, targetWeight: "", targetDay: "" };
    expect(Object.keys(errorsOf(empty)).sort()).toEqual(Object.keys(empty).sort());
  });

  it("only asks for what the goal needs", () => {
    const rest = { strengthTraining: null, targetWeight: "", targetDay: "" };
    expect(parsePlanFields({ ...fields, ...rest, kind: "recomposition" }, TODAY)).toMatchObject({
      plan: { strengthTraining: true, target: null },
    });
    expect(errorsOf({ ...rest, kind: "maintain" })).toEqual({ strengthTraining: "Choose one." });
    expect(Object.keys(errorsOf({ ...rest, kind: "gain" })).sort()).toEqual(["targetDay", "targetWeight"]);
  });

  it("keeps counting from the same day while the goal and activity stay the same", () => {
    const later = addDays(TODAY, 20);
    const continueFrom = (previous: GoalPlan, change: Partial<PlanFields>) => {
      const result = parsePlanFields({ ...fields, ...change }, later, { previous, measuredActivity: 1.473 });
      if ("errors" in result) throw new Error(JSON.stringify(result.errors));
      const { activity, since, chosenActivity } = result.plan;
      return { activity, since, chosenActivity };
    };
    const fresh = { since: undefined, chosenActivity: undefined };
    expect(continueFrom(man, { targetWeight: "79" })).toEqual({ ...fresh, activity: 1.6, since: TODAY });
    expect(continueFrom(man, { activity: 1.8 })).toEqual({ ...fresh, activity: 1.8 });
    expect(continueFrom(man, { kind: "maintain" })).toEqual({ ...fresh, activity: 1.6 });

    expect(continueFrom(man, { activity: "measured" })).toEqual({ activity: 1.473, since: TODAY, chosenActivity: 1.6 });
    const measured: GoalPlan = { ...man, startDay: addDays(TODAY, 10), activity: 1.5, since: TODAY, chosenActivity: 1.6 };
    expect(continueFrom(measured, { activity: "measured" })).toEqual({ activity: 1.473, since: TODAY, chosenActivity: 1.6 });
    // Back to the level chosen first.
    expect(continueFrom(measured, {})).toEqual({ ...fresh, activity: 1.6, since: TODAY });
    // For another goal, what was measured is the new first guess.
    expect(continueFrom(measured, { kind: "maintain", activity: "measured" })).toEqual({ ...fresh, activity: 1.473 });
  });

  it("can't use a measurement that isn't there", () => {
    expect(errorsOf({ activity: "measured" })).toEqual({ activity: "Choose one." });
  });

  it("is only for adults", () => {
    expect(errorsOf({ age: "17" }).age).toContain("only for adults");
    expect(errorsOf({ age: "101" }).age).toContain("18 to 100");
    expect(errorsOf({ age: "" }).age).toContain("18 to 100");
  });

  it("checks the target weight", () => {
    expect(errorsOf({ targetWeight: "85" }).targetWeight).toContain("less than");
    expect(errorsOf({ kind: "gain", targetWeight: "85" }).targetWeight).toContain("more than");
    expect(errorsOf({ targetWeight: "59.9" }).targetWeight).toBe("Below 60 kg is underweight for your height.");
    expect(errorsOf({ targetWeight: "60" })).toEqual({});
    // Someone underweight can still plan to gain, but not to eat less.
    expect(errorsOf({ kind: "gain", weight: "55", targetWeight: "58" })).toEqual({});
    expect(errorsOf({ kind: "recomposition", weight: "55" }).weight).toContain("underweight");
  });

  it("checks the date", () => {
    expect(errorsOf({ targetDay: "2027-01-03" }).targetDay).toContain("a week from now");
    expect(errorsOf({ targetDay: "2027-01-04" })).toEqual({});
    expect(errorsOf({ targetDay: "2028-12-27" })).toEqual({});
    expect(errorsOf({ targetDay: "2028-12-28" }).targetDay).toContain("within 2 years");
  });
});
