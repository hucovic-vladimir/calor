import { addDays, daysBetween } from "../dates.ts";
import type { GoalPlan, Goals, WeighIn } from "../types.ts";
import { dailyWeights, intakeToStayAt, restingKcal } from "./energy.ts";
import { calculateGoals, isUsable, type PlanResult } from "./plan.ts";

/**
 * Works out what the user really uses from what they ate and how their weight
 * changed. The idea is from Hall & Chow 2011, doi:10.3945/ajcn.111.014399, and was
 * checked in people by Sanghvi 2015, doi:10.3945/ajcn.115.111070. Instead of their
 * straight line, it fits the model in `energy.ts` to the weigh-ins.
 *
 * The numbers below that have no source are our own choices. The simulation in
 * `measure.test.ts` shows what they lead to.
 */

/** Day-to-day changes are about 0.5 kg (Hall & Chow). More here, because they last for some days. */
const WEIGHT_NOISE_KG = 0.7;
/** How far off the formula and the chosen activity level usually are together. */
const FORMULA_ERROR = 0.12;
/** Water that comes or goes in the first weeks of eating differently, and how fast. */
const WATER_KG = 1.5;
const WATER_DAYS = 5;

const MIN_DAYS = 28;
/** Activity changes with time, so older weigh-ins don't count. */
const MAX_DAYS = 56;
/** The model starts earlier than that, so that it's past its own first weeks by then. */
const LEAD_DAYS = 28;
const MIN_WEIGH_INS = 4;
const MIN_WEIGH_IN_SPAN = 21;
/** After this many days, the last weight isn't the current one any more. */
export const RECENT_DAYS = 7;
const MIN_LOGGED_SHARE = 0.75;
/** A day with less than this share of the usual calories probably has food missing. */
const INCOMPLETE_SHARE = 0.5;
/** Times resting energy. People are at 1.4 to 2.4 (EFSA). Lower here, because most people log too little. */
const PLAUSIBLE_ACTIVITY = { min: 1.1, max: 2.5 };

const MIN_DIFFERENCE = 100;
/** Goals that are about the same as now aren't worth a question. */
const MIN_GOAL_CHANGE = 50;
const MIN_DAYS_SINCE_CHANGE = 14;
const MIN_DAYS_LEFT = 14;

/** Nearby weigh-ins count more: this is the standard deviation of a bell curve. */
const TREND_DAYS = 7;
const TREND_REACH = 3 * TREND_DAYS;
/** Slopes are rarely over 0.1 kg a day. With few weigh-ins, this keeps the line flat. */
const TREND_FLATNESS = (WEIGHT_NOISE_KG / 0.1) ** 2;

/**
 * The weight on a day without the daily ups and downs, or null if there are no
 * weigh-ins around it. A straight line through the nearby ones: an average
 * would lag behind while the weight is changing.
 */
export function trendAt(weighIns: readonly WeighIn[], day: string): number | null {
  const near = weighIns.flatMap(({ date, weightKg }) => {
    const x = daysBetween(day, date);
    return Math.abs(x) <= TREND_REACH ? [{ x, y: weightKg, share: Math.exp(-0.5 * (x / TREND_DAYS) ** 2) }] : [];
  });
  const total = near.reduce((sum, { share }) => sum + share, 0);
  if (total === 0) return null;
  const middle = near.reduce((sum, { x, share }) => sum + share * x, 0) / total;
  const mean = near.reduce((sum, { y, share }) => sum + share * y, 0) / total;
  const spread = near.reduce((sum, { x, share }) => sum + share * (x - middle) ** 2, 0);
  const slope = near.reduce((sum, { x, y, share }) => sum + share * (x - middle) * (y - mean), 0) / (spread + TREND_FLATNESS);
  return mean - slope * middle;
}

/** The trend today, or null if the last weigh-in is too old to know. `weighIns` are sorted by date. */
export function currentWeight(weighIns: readonly WeighIn[], today: string): number | null {
  const last = weighIns.findLast(({ date }) => date <= today);
  if (!last || daysBetween(last.date, today) > RECENT_DAYS) return null;
  return trendAt(weighIns.filter(({ date }) => date <= today), today);
}

/** Whether the target weight was reached before its date. */
export function hasReachedTarget({ kind, target, startDay }: GoalPlan, weighIns: readonly WeighIn[], today: string): boolean {
  const weight = currentWeight(weighIns, today);
  if (!target || weight === null) return false;
  // A single low weight is only a good day.
  if (weighIns.filter(({ date }) => date >= startDay && date <= today).length < MIN_WEIGH_INS) return false;
  return kind === "lose" ? weight <= target.weightKg : weight >= target.weightKg;
}

export type Measurement =
  | { status: "tooEarly"; from: string }
  | { status: "fewWeighIns" | "oldWeighIn" | "fewFoodDays" | "mismatch" }
  | {
      status: "ready";
      /** The current weight, without the daily ups and downs. */
      weightKg: number;
      /** Calories that keep the current weight, as the user logs them. */
      uses: number;
      /** What the plan thinks they are. */
      expected: number;
      /** `uses` divided by resting energy. */
      activity: number;
      /** Standard error of `uses`. */
      uncertainty: number;
    };

/** The first day whose food and weigh-ins are needed. */
export function firstNeededDay({ since, startDay }: GoalPlan, today: string): string {
  const earliest = addDays(today, -MAX_DAYS - LEAD_DAYS);
  const start = since ?? startDay;
  return start > earliest ? start : earliest;
}

/** `kcalByDay` has the days with entries. `weighIns` are sorted by date. */
export function measure(
  plan: GoalPlan,
  weighIns: readonly WeighIn[],
  kcalByDay: ReadonlyMap<string, number>,
  today: string,
): Measurement {
  const since = plan.since ?? plan.startDay;
  if (daysBetween(since, today) < MIN_DAYS) return { status: "tooEarly", from: addDays(since, MIN_DAYS) };

  const oldest = addDays(today, -MAX_DAYS);
  const windowStart = since > oldest ? since : oldest;
  const used = weighIns.filter(({ date }) => date >= windowStart && date <= today);
  const [first, last] = [used[0], used.at(-1)];
  if (!first || !last || used.length < MIN_WEIGH_INS || daysBetween(first.date, last.date) < MIN_WEIGH_IN_SPAN) {
    return { status: "fewWeighIns" };
  }
  const weightKg = currentWeight(weighIns, today);
  if (weightKg === null) return { status: "oldWeighIn" };

  // Today isn't over, so it doesn't count.
  const start = firstNeededDay(plan, today);
  const logged = Array.from({ length: daysBetween(start, today) }, (_, index) => kcalByDay.get(addDays(start, index)) ?? null);
  const usual = median(logged.filter((kcal) => kcal !== null));
  const complete = logged.map((kcal) => (kcal !== null && kcal >= usual * INCOMPLETE_SHARE ? kcal : null));
  const inWindow = complete.slice(daysBetween(start, windowStart));
  const known = inWindow.filter((kcal) => kcal !== null);
  if (known.length < inWindow.length * MIN_LOGGED_SHARE) return { status: "fewFoodDays" };
  const average = known.reduce((sum, kcal) => sum + kcal, 0) / known.length;

  const points = used.map(({ date, weightKg: y }) => ({ day: daysBetween(start, date), y }));
  const intakes = complete.map((kcal) => kcal ?? average);
  const { body, activity, error } = fit(plan, first.weightKg, intakes, points);
  if (activity < PLAUSIBLE_ACTIVITY.min || activity > PLAUSIBLE_ACTIVITY.max) return { status: "mismatch" };

  const uses = intakeToStayAt(body, activity, weightKg);
  return {
    status: "ready",
    weightKg,
    uses,
    expected: intakeToStayAt(plan, plan.activity, weightKg),
    activity: uses / restingKcal({ ...plan, weightKg }),
    uncertainty: error * restingKcal(body),
  };
}

type Point = { day: number; y: number };
type Three = [number, number, number];

/**
 * Finds the activity, starting weight and water change that explain the
 * weigh-ins best, by least squares. The chosen activity counts as one more
 * measurement, so a few weigh-ins change little and many change more.
 */
function fit(plan: GoalPlan, firstWeight: number, intakes: number[], points: Point[]) {
  const chosen = plan.chosenActivity ?? plan.activity;
  let [activity, startKg, waterKg] = [chosen, firstWeight, 0];
  const bodyAt = (weightKg: number) => ({ ...plan, weightKg });
  const waterShare = (day: number) => 1 - Math.exp(-day / WATER_DAYS);
  let normal: [Three, Three, Three] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];

  // The model is close to a straight line in all three, so this settles quickly.
  for (let round = 0; round < 5; round++) {
    const weights = dailyWeights(bodyAt(startKg), activity, intakes);
    const moreActive = dailyWeights(bodyAt(startKg), activity + 0.01, intakes);
    const heavier = dailyWeights(bodyAt(startKg + 0.1), activity, intakes);
    const beforeActivity = 1 / (chosen * FORMULA_ERROR) ** 2;
    const beforeWater = 1 / WATER_KG ** 2;
    normal = [[beforeActivity, 0, 0], [0, 0, 0], [0, 0, beforeWater]];
    const pull: Three = [(chosen - activity) * beforeActivity, 0, -waterKg * beforeWater];
    for (const { day, y } of points) {
      const model = weights[day]!;
      const effects: Three = [(moreActive[day]! - model) / 0.01, (heavier[day]! - model) / 0.1, waterShare(day)];
      const rest = y - model - waterKg * waterShare(day);
      for (const row of [0, 1, 2] as const) {
        pull[row] += (effects[row] * rest) / WEIGHT_NOISE_KG ** 2;
        for (const column of [0, 1, 2] as const) normal[row][column] += (effects[row] * effects[column]) / WEIGHT_NOISE_KG ** 2;
      }
    }
    const step = solve(normal, pull);
    activity += step[0];
    startKg += step[1];
    waterKg += step[2];
  }
  return { activity, body: bodyAt(startKg), error: Math.sqrt(solve(normal, [1, 0, 0])[0]) };
}

/** Solves three linear equations by Cramer's rule. */
function solve([a, b, c]: [Three, Three, Three], right: Three): Three {
  const determinant = (x: Three, y: Three, z: Three) =>
    x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]);
  const whole = determinant(a, b, c);
  const replaced = (row: Three, column: number, value: number) => row.with(column, value) as Three;
  return [0, 1, 2].map(
    (column) =>
      determinant(replaced(a, column, right[0]), replaced(b, column, right[1]), replaced(c, column, right[2])) / whole,
  ) as Three;
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

export type Correction = {
  uses: number;
  expected: number;
  plan: GoalPlan;
  result: PlanResult;
  /** Without a problem or a warning, so it can be used without looking at other options. */
  simple: boolean;
};

/** Whether the difference is too small to change the goals. */
export const isAsExpected = ({ uses, expected }: { uses: number; expected: number }): boolean =>
  Math.abs(uses - expected) < MIN_DIFFERENCE;

/** New goals, if the measured calories show that the current ones are off. */
export function suggestCorrection(plan: GoalPlan, goals: Goals, measured: Measurement, today: string): Correction | null {
  if (measured.status !== "ready") return null;
  const { uses, expected } = measured;
  if (isAsExpected(measured)) return null;
  if (daysBetween(plan.startDay, today) < MIN_DAYS_SINCE_CHANGE) return null;
  if (plan.target && daysBetween(today, plan.target.day) <= MIN_DAYS_LEFT) return null;
  const corrected = correctPlan(plan, measured, today);
  const result = calculateGoals(corrected);
  if (goals.kcal !== null && Math.abs(result.goals.kcal - goals.kcal) < MIN_GOAL_CHANGE) return null;
  return { uses, expected, plan: corrected, result, simple: isUsable(result) && result.problem === null };
}

function correctPlan(plan: GoalPlan, measured: Extract<Measurement, { status: "ready" }>, today: string): GoalPlan {
  return {
    ...plan,
    weightKg: Math.round(measured.weightKg * 10) / 10,
    activity: roundActivity(measured.activity),
    startDay: today,
    since: plan.since ?? plan.startDay,
    chosenActivity: plan.chosenActivity ?? plan.activity,
  };
}

export const roundActivity = (activity: number): number => Math.round(activity * 1000) / 1000;
