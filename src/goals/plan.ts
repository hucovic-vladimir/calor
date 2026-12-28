import { addDays, daysBetween, formatFullDate } from "../dates.ts";
import type { GoalPlan, Nutrients } from "../types.ts";
import { intakeForTarget, intakeToStayAt, restingKcal } from "./energy.ts";

type Kind = GoalPlan["kind"];

export const KIND_LABELS: Record<Kind, string> = {
  lose: "Lose weight",
  gain: "Gain muscle",
  recomposition: "Recomposition",
  maintain: "Maintain",
};

/**
 * Activity levels of the EU food safety authority (EFSA, 2017 summary report,
 * table 1). The examples follow the NIH Body Weight Planner.
 */
export const ACTIVITIES = [
  { value: 1.4, label: "Mostly sitting", example: "Desk job, hardly any exercise" },
  { value: 1.6, label: "Moderately active", example: "Desk job, some exercise every week" },
  { value: 1.8, label: "Active", example: "On your feet for part of the day, exercise more than once a week" },
  { value: 2, label: "Very active", example: "Physical work and regular exercise" },
] as const;

/** Not chosen from the list, so it comes from weigh-ins. */
export const isMeasured = (activity: number): boolean => !ACTIVITIES.some(({ value }) => value === activity);

export const needsTarget = (kind: Kind): boolean => kind === "lose" || kind === "gain";

/** These only work with strength training, so there's no point in asking. */
export const assumesTraining = (kind: Kind): boolean => kind === "gain" || kind === "recomposition";

/**
 * Grams per kg of body weight, picked from these ranges:
 * - Losing with training: 2.3 to 3.1 g per kg of lean mass, about 1.8 to 2.4 per kg of weight
 *   (Helms 2014, doi:10.1123/ijsnem.2013-0054). Without: 1.2 to 1.6 (Leidy 2015, doi:10.3945/ajcn.114.084038).
 * - Gaining: 1.6 to 2.2 (Morton 2018, doi:10.1136/bjsports-2017-097608).
 * - Maintaining with training: 1.4 to 2.0 (ISSN 2017, doi:10.1186/s12970-017-0177-8).
 *   Without: at least 0.83 (EFSA).
 */
function proteinPerKg({ kind, strengthTraining }: GoalPlan): number {
  if (kind === "gain") return 1.8;
  if (kind === "recomposition") return 2;
  if (kind === "lose") return strengthTraining ? 2 : 1.4;
  return strengthTraining ? 1.4 : 1;
}

/** Our own choice, so that protein doesn't get unrealistic at a high weight. */
const PROTEIN_MAX_BMI = 30;
/** The top of the range in the US Dietary Reference Intakes. Leaves room for carbs when there are few calories. */
const PROTEIN_MAX_SHARE = 0.35;
/** EFSA advises 20 to 35% of energy. */
const FAT_SHARE = 0.3;
/** Our own choice. A deficit of about 500 kcal stops muscle gain (Murphy 2022, doi:10.1111/sms.14075). */
const RECOMPOSITION_SHARE = 0.95;
/** Share of the weight lost in a week. 0.7% kept muscle in athletes (Garthe 2011, doi:10.1123/ijsnem.21.2.97). */
const GOOD_WEEKLY_LOSS = 0.007;
const MAX_WEEKLY_LOSS = 0.01;
/** Advised for gaining: up to 20% over maintenance (Iraki 2019, doi:10.3390/sports7070154). */
const MAX_SURPLUS = 0.2;
/** The lowest daily targets in the 2013 AHA/ACC/TOS guideline on overweight and obesity. */
export const MIN_KCAL = { female: 1200, male: 1500 };
export const MAX_DAYS = 730;

export type PlanProblem = {
  /** "fast" is only a warning. The others can't be used. */
  kind: "fast" | "tooFast" | "tooLittle" | "tooMuch";
  /** The first day without a problem, or null if there is none in the next two years. */
  betterDay: string | null;
};

export type PlanResult = {
  goals: { [Key in keyof Nutrients]: number };
  resting: number;
  maintenance: number;
  /** To stay at the target weight once it's reached. */
  stay: number | null;
  /** Share of the weight that changes in a week. */
  weeklyChange: number;
  /** How far the calories are over maintenance, as a share of it. */
  surplus: number;
  proteinPerKg: number;
  problem: PlanProblem | null;
};

export const isUsable = ({ problem }: PlanResult): boolean => problem === null || problem.kind === "fast";

export function calculateGoals(plan: GoalPlan): PlanResult {
  const resting = restingKcal(plan);
  const maintenance = resting * plan.activity;
  const { target } = plan;
  const days = target ? daysBetween(plan.startDay, target.day) : 0;
  const intake = target ? intakeForTarget(plan, plan.activity, target.weightKg, days) : steadyIntake(plan, maintenance);
  return {
    goals: splitMacros(plan, intake),
    resting,
    maintenance,
    stay: target && intakeToStayAt(plan, plan.activity, target.weightKg),
    weeklyChange: weeklyChange(plan, days),
    surplus: intake / maintenance - 1,
    proteinPerKg: proteinPerKg(plan),
    problem: findProblem(plan, maintenance, intake, days),
  };
}

function steadyIntake({ kind, sex }: GoalPlan, maintenance: number): number {
  if (kind !== "recomposition") return maintenance;
  return Math.min(maintenance, Math.max(maintenance * RECOMPOSITION_SHARE, MIN_KCAL[sex]));
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

function splitMacros(plan: GoalPlan, intake: number): PlanResult["goals"] {
  const kcal = roundTo(intake, 10);
  const weight = Math.min(plan.weightKg, PROTEIN_MAX_BMI * (plan.heightCm / 100) ** 2);
  const protein = roundTo(Math.min(proteinPerKg(plan) * weight, (kcal * PROTEIN_MAX_SHARE) / 4), 5);
  const fat = roundTo((kcal * FAT_SHARE) / 9, 5);
  const carbs = roundTo((kcal - 4 * protein - 9 * fat) / 4, 5);
  return { kcal, protein, carbs, fat };
}

const weeklyChange = ({ weightKg, target }: GoalPlan, days: number): number =>
  target ? (Math.abs(target.weightKg - weightKg) / weightKg / days) * 7 : 0;

function problemKind(plan: GoalPlan, maintenance: number, intake: number, days: number): PlanProblem["kind"] | null {
  if (!plan.target) return null;
  if (plan.kind === "gain") return intake > maintenance * (1 + MAX_SURPLUS) ? "tooMuch" : null;
  const change = weeklyChange(plan, days);
  if (change > MAX_WEEKLY_LOSS) return "tooFast";
  if (roundTo(intake, 10) < MIN_KCAL[plan.sex]) return "tooLittle";
  return change > GOOD_WEEKLY_LOSS ? "fast" : null;
}

function findProblem(plan: GoalPlan, maintenance: number, intake: number, days: number): PlanProblem | null {
  const kind = problemKind(plan, maintenance, intake, days);
  if (kind === null || !plan.target) return null;
  const isFine = (later: number) => {
    // Quick to check, unlike the calories.
    if (plan.kind === "lose" && weeklyChange(plan, later) > GOOD_WEEKLY_LOSS) return false;
    const laterIntake = intakeForTarget(plan, plan.activity, plan.target!.weightKg, later);
    return problemKind(plan, maintenance, laterIntake, later) === null;
  };
  if (!isFine(MAX_DAYS)) return { kind, betterDay: null };
  // More time never makes it harder, so the first good day can be found by halving.
  let bad = days;
  let good = MAX_DAYS;
  while (good - bad > 1) {
    const middle = Math.floor((bad + good) / 2);
    if (isFine(middle)) good = middle;
    else bad = middle;
  }
  return { kind, betterDay: addDays(plan.startDay, good) };
}

export const formatKg = (kg: number): string => `${kg.toLocaleString("en-GB", { maximumFractionDigits: 1 })} kg`;

/** For example "Lose weight: 78 kg by 14 May 2027". */
export function describePlan({ kind, target }: GoalPlan): string {
  return target ? `${KIND_LABELS[kind]}: ${formatKg(target.weightKg)} by ${formatFullDate(target.day)}` : KIND_LABELS[kind];
}
