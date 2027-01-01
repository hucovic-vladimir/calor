import type { GoalPlan, Place, PlanAnswers, WorkoutPlan } from "../types.ts";

/** Answers while they are being filled in. */
export type Draft = Omit<PlanAnswers, "goal" | "experience" | "days" | "pairs"> & {
  goal: PlanAnswers["goal"] | null;
  experience: PlanAnswers["experience"] | null;
  /** `null` is the only place, or the first one. */
  days: { weekday: number; placeId: string | null }[];
  /** `null` until the user chooses, because it depends on the minutes. */
  pairs: boolean | null;
};

export const STEPS = ["goal", "experience", "days", "places", "focus", "plan"] as const;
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
  if (saved) return structuredClone(saved.answers);
  const goal = goalPlan && (goalPlan.kind === "maintain" ? "fit" : goalPlan.kind);
  return { ...DEFAULT_ANSWERS, goal, experience: null, pairs: null };
}

const placeFor = (placeId: string | null, places: Place[]): Place | undefined => places.find(({ id }) => id === placeId) ?? places[0];

/** The first step that isn't complete, or "plan" when everything is. */
export function missingStep(draft: Draft, places: Place[]): Step {
  if (draft.goal === null) return "goal";
  if (draft.experience === null) return "experience";
  if (draft.days.length === 0) return "days";
  if (places.length === 0) return "places";
  return "plan";
}

/** `null` while something is missing. */
export function toAnswers(draft: Draft, places: Place[]): PlanAnswers | null {
  const { goal, experience } = draft;
  if (goal === null || experience === null || missingStep(draft, places) !== "plan") return null;
  return {
    ...draft,
    goal,
    experience,
    days: draft.days.map(({ weekday, placeId }) => ({ weekday, placeId: placeFor(placeId, places)!.id })),
    pairs: usesPairs(draft),
  };
}

/** Whether two sets of answers lead to the same plan. */
export const isSame = (a: PlanAnswers, b: PlanAnswers): boolean => {
  const key = ({ goal, experience, days, minutes, focus, easyOn, pairs }: PlanAnswers) =>
    JSON.stringify([goal, experience, days.map(({ weekday, placeId }) => [weekday, placeId]), minutes, focus.toSorted(), easyOn.toSorted(), pairs]);
  return key(a) === key(b);
};

/** The plan to save, for new answers and the workouts made from them. Saving it sets the time. */
export function toPlan(saved: WorkoutPlan | null, answers: PlanAnswers, workouts: WorkoutPlan["workouts"], today: string): WorkoutPlan {
  const isNewStart = !saved || (answers.experience === "new" && saved.answers.experience !== "new");
  const days = (items: PlanAnswers["days"]) => items.map(({ weekday }) => weekday).join();
  return {
    answers,
    workouts,
    hidden: saved?.hidden ?? [],
    startDay: isNewStart ? today : saved.startDay,
    daysFrom: saved && days(saved.answers.days) === days(answers.days) ? saved.daysFrom : today,
    updatedAt: "",
  };
}
