import { addDays, daysBetween, isDay } from "../dates.ts";
import { parseDecimal } from "../numbers.ts";
import type { GoalPlan } from "../types.ts";
import { assumesTraining, formatKg, MAX_DAYS, needsTarget } from "./plan.ts";

/** What's in the form. `null` means nothing is chosen yet. */
export type PlanFields = Pick<GoalPlan, "kind"> & {
  sex: GoalPlan["sex"] | null;
  age: string;
  height: string;
  weight: string;
  activity: number | null;
  strengthTraining: boolean | null;
  targetWeight: string;
  targetDay: string;
};
export type PlanErrors = Partial<Record<keyof PlanFields, string>>;

const MIN_DAYS = 7;
/** Below this BMI an adult is underweight (WHO). */
const MIN_BMI = 18.5;

export const firstTargetDay = (today: string): string => addDays(today, MIN_DAYS);
export const lastTargetDay = (today: string): string => addDays(today, MAX_DAYS);

/** Checks the goal calculator's form. The plan starts today. */
export function parsePlanFields(fields: PlanFields, today: string): { plan: GoalPlan } | { errors: PlanErrors } {
  const { kind, sex, activity } = fields;
  const errors: PlanErrors = {};

  function read(key: "age" | "height" | "weight" | "targetWeight", min: number, max: number, unit: string): number | null {
    const value = parseDecimal(fields[key]);
    if (value !== null && value >= min && value <= max) return value;
    errors[key] = `Enter a number from ${min} to ${max}${unit}.`;
    return null;
  }

  if (sex === null) errors.sex = "Choose one.";
  if (activity === null) errors.activity = "Choose one.";
  const strengthTraining = assumesTraining(kind) || fields.strengthTraining;
  if (strengthTraining === null) errors.strengthTraining = "Choose one.";

  const age = read("age", 18, 100, "");
  if (age === null && (parseDecimal(fields.age) ?? 18) < 18) errors.age = "This calculator is only for adults.";
  const heightCm = read("height", 120, 230, " cm");
  const weightKg = read("weight", 35, 300, " kg");
  const lowestKg = heightCm === null ? 0 : Math.ceil(MIN_BMI * (heightCm / 100) ** 2 * 10) / 10;

  let target: GoalPlan["target"] = null;
  if (needsTarget(kind)) {
    const targetKg = read("targetWeight", 35, 300, " kg");
    if (targetKg !== null && weightKg !== null) {
      if (kind === "lose" && targetKg >= weightKg) errors.targetWeight = "Enter less than your current weight.";
      else if (kind === "gain" && targetKg <= weightKg) errors.targetWeight = "Enter more than your current weight.";
      else if (kind === "lose" && targetKg < lowestKg) {
        errors.targetWeight = `Below ${formatKg(lowestKg)} is underweight for your height.`;
      }
    }
    const day = fields.targetDay;
    if (!isDay(day)) errors.targetDay = "Choose a date.";
    else if (daysBetween(today, day) < MIN_DAYS) errors.targetDay = "Choose a date at least a week from now.";
    else if (daysBetween(today, day) > MAX_DAYS) errors.targetDay = "Choose a date within 2 years.";
    if (targetKg !== null) target = { weightKg: targetKg, day };
  } else if (kind === "recomposition" && weightKg !== null && weightKg < lowestKg) {
    errors.weight = "That's underweight for your height, so eating less doesn't fit. Choose another goal.";
  }

  if (
    Object.keys(errors).length > 0 ||
    sex === null ||
    activity === null ||
    strengthTraining === null ||
    age === null ||
    heightCm === null ||
    weightKg === null
  ) {
    return { errors };
  }
  return { plan: { kind, sex, age, heightCm, weightKg, activity, strengthTraining, startDay: today, target } };
}
