import type { GoalPlan, Place, PlanAnswers, WorkoutPlan } from "../types.ts";
import { AGE, MAX_HEART_RATE } from "./cardio.ts";

/** Answers while they are being filled in. */
export type Draft = Omit<PlanAnswers, "goal" | "experience" | "days" | "pairs" | "age" | "maxHeartRate"> & {
  goal: PlanAnswers["goal"] | null;
  experience: PlanAnswers["experience"] | null;
  /** `null` is the only place, or the first one. */
  days: { weekday: number; placeId: string | null }[];
  /** `null` until the user chooses, because it depends on the minutes. */
  pairs: boolean | null;
  /** As typed. Both are optional. */
  age: string;
  maxHeartRate: string;
};

export const STEPS = ["goal", "experience", "days", "places", "focus", "cardio", "plan"] as const;
export type Step = (typeof STEPS)[number];

export const MINUTES = [20, 30, 45, 60, 75, 90];
/** In short workouts, alternating exercises is the best way to fit more in. */
const PAIRS_UP_TO_MINUTES = 45;
export const usesPairs = ({ pairs, minutes }: Pick<Draft, "pairs" | "minutes">): boolean => pairs ?? minutes <= PAIRS_UP_TO_MINUTES;

export const DEFAULT_ANSWERS: PlanAnswers = {
  goal: "gain",
  experience: "some",
  days: [],
  minutes: 60,
  focus: [],
  easyOn: [],
  pairs: false,
  cardio: [],
};

export function startDraft(saved: WorkoutPlan | null, goalPlan: GoalPlan | null): Draft {
  const known = String(goalPlan?.age ?? "");
  if (saved) {
    const { age, maxHeartRate, ...answers } = structuredClone(saved.answers);
    // With cardio, a missing age was left out on purpose.
    return { ...answers, age: String(age ?? (answers.cardio.length > 0 ? "" : known)), maxHeartRate: String(maxHeartRate ?? "") };
  }
  const goal = goalPlan && (goalPlan.kind === "maintain" ? "fit" : goalPlan.kind);
  return { ...DEFAULT_ANSWERS, goal, experience: null, pairs: null, age: known, maxHeartRate: "" };
}

/** `undefined` if it's empty, `null` if it can't be right. */
function readWhole(text: string, [min, max]: [number, number]): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  return /^\d+$/.test(trimmed) && Number(trimmed) >= min && Number(trimmed) <= max ? Number(trimmed) : null;
}
export const readAge = ({ age }: Pick<Draft, "age">) => readWhole(age, AGE);
export const readMaxHeartRate = ({ maxHeartRate }: Pick<Draft, "maxHeartRate">) => readWhole(maxHeartRate, MAX_HEART_RATE);

/** What is known about the heart, without what can't be right. */
export function toHeart(draft: Pick<Draft, "age" | "maxHeartRate">): Pick<PlanAnswers, "age" | "maxHeartRate"> {
  const [age, maxHeartRate] = [readAge(draft), readMaxHeartRate(draft)];
  return { ...(age && { age }), ...(maxHeartRate && { maxHeartRate }) };
}

const placeFor = (placeId: string | null, places: Place[]): Place | undefined => places.find(({ id }) => id === placeId) ?? places[0];

/** The first step that isn't complete, or "plan" when everything is. */
export function missingStep(draft: Draft, places: Place[]): Step {
  if (draft.goal === null) return "goal";
  if (draft.experience === null) return "experience";
  if (draft.days.length === 0 && draft.cardio.length === 0) return "days";
  // Cardio alone needs no equipment.
  if (draft.days.length > 0 && places.length === 0) return "places";
  if (draft.cardio.some(({ weekdays }) => weekdays.length === 0)) return "cardio";
  return "plan";
}

/** `null` while something is missing. */
export function toAnswers(draft: Draft, places: Place[]): PlanAnswers | null {
  const { goal, experience, age: _age, maxHeartRate: _max, ...others } = draft;
  if (goal === null || experience === null || missingStep(draft, places) !== "plan") return null;
  return {
    ...others,
    ...toHeart(draft),
    goal,
    experience,
    days: draft.days.map(({ weekday, placeId }) => ({ weekday, placeId: placeFor(placeId, places)!.id })),
    pairs: usesPairs(draft),
  };
}

/** Whether two sets of answers lead to the same strength training. */
export const isSameStrength = (a: PlanAnswers, b: PlanAnswers): boolean => {
  const key = ({ goal, experience, days, minutes, focus, easyOn, pairs }: PlanAnswers) =>
    JSON.stringify([goal, experience, days.map(({ weekday, placeId }) => [weekday, placeId]), minutes, focus.toSorted(), easyOn.toSorted(), pairs]);
  return key(a) === key(b);
};

const isSameCardio = (a: PlanAnswers, b: PlanAnswers): boolean => {
  const key = ({ cardio, age, maxHeartRate }: PlanAnswers) =>
    JSON.stringify([
      cardio.map(({ activity, zone, minutes, intervals, weekdays }) => [activity, zone, minutes, intervals, weekdays]),
      // Only used for cardio.
      ...(cardio.length > 0 ? [age ?? null, maxHeartRate ?? null] : []),
    ]);
  return key(a) === key(b);
};

export const isSame = (a: PlanAnswers, b: PlanAnswers): boolean => isSameStrength(a, b) && isSameCardio(a, b);

/** The plan to save, for new answers and the workouts made from them. Saving it sets the time. */
export function toPlan(saved: WorkoutPlan | null, answers: PlanAnswers, workouts: WorkoutPlan["workouts"], today: string): WorkoutPlan {
  const isNewStart = !saved || (answers.experience === "new" && saved.answers.experience !== "new");
  const days = ({ days, cardio }: PlanAnswers) => JSON.stringify([days.map(({ weekday }) => weekday), cardio.flatMap(({ weekdays }) => weekdays).sort()]);
  return {
    answers,
    workouts,
    hidden: saved?.hidden ?? [],
    startDay: isNewStart ? today : saved.startDay,
    daysFrom: saved && days(saved.answers) === days(answers) ? saved.daysFrom : today,
    updatedAt: "",
  };
}
