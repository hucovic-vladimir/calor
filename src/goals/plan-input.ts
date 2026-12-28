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
  activity: number | "measured" | null;
  strengthTraining: boolean | null;
  targetWeight: string;
  targetDay: string;
};
export type PlanErrors = Partial<Record<keyof PlanFields, string>>;

const WEIGHT = { min: 35, max: 300 };
export const WEIGHT_ERROR = `Enter a number from ${WEIGHT.min} to ${WEIGHT.max} kg.`;

/** null if it isn't a number, or not a weight an adult can have. */
export function parseWeight(text: string): number | null {
  const value = parseDecimal(text);
  return value !== null && value >= WEIGHT.min && value <= WEIGHT.max ? value : null;
}

const MIN_DAYS = 7;
/** Below this BMI an adult is underweight (WHO). */
const MIN_BMI = 18.5;

export const firstTargetDay = (today: string): string => addDays(today, MIN_DAYS);
export const lastTargetDay = (today: string): string => addDays(today, MAX_DAYS);

type Known = {
  /** The plan that is in use now. */
  previous?: GoalPlan | null;
  /** The activity found from weigh-ins. */
  measuredActivity?: number | null;
};

/** Checks the goal calculator's form. The plan starts today. */
export function parsePlanFields(
  fields: PlanFields,
  today: string,
  { previous = null, measuredActivity = null }: Known = {},
): { plan: GoalPlan } | { errors: PlanErrors } {
  const { kind, sex } = fields;
  const activity = fields.activity === "measured" ? measuredActivity : fields.activity;
  const errors: PlanErrors = {};

  function read(key: "age" | "height", min: number, max: number, unit: string): number | null {
    const value = parseDecimal(fields[key]);
    if (value !== null && value >= min && value <= max) return value;
    errors[key] = `Enter a number from ${min} to ${max}${unit}.`;
    return null;
  }

  function readWeight(key: "weight" | "targetWeight"): number | null {
    const value = parseWeight(fields[key]);
    if (value === null) errors[key] = WEIGHT_ERROR;
    return value;
  }

  if (sex === null) errors.sex = "Choose one.";
  if (activity === null) errors.activity = "Choose one.";
  const strengthTraining = assumesTraining(kind) || fields.strengthTraining;
  if (strengthTraining === null) errors.strengthTraining = "Choose one.";

  const age = read("age", 18, 100, "");
  if (age === null && (parseDecimal(fields.age) ?? 18) < 18) errors.age = "This calculator is only for adults.";
  const heightCm = read("height", 120, 230, " cm");
  const weightKg = readWeight("weight");
  const lowestKg = heightCm === null ? 0 : Math.ceil(MIN_BMI * (heightCm / 100) ** 2 * 10) / 10;

  let target: GoalPlan["target"] = null;
  if (needsTarget(kind)) {
    const targetKg = readWeight("targetWeight");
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
  const plan: GoalPlan = { kind, sex, age, heightCm, weightKg, activity, strengthTraining, startDay: today, target };
  return { plan: { ...plan, ...continued(previous, plan, fields.activity === "measured") } };
}

/** What stays from the previous plan, so that weigh-ins since then still count. */
function continued(previous: GoalPlan | null, { kind, activity }: GoalPlan, measured: boolean): Partial<GoalPlan> {
  // Another goal means eating differently from now on.
  if (previous?.kind !== kind) return {};
  const since = previous.since ?? previous.startDay;
  const chosenActivity = previous.chosenActivity ?? previous.activity;
  if (measured) return { since, chosenActivity };
  return activity === chosenActivity ? { since } : {};
}
