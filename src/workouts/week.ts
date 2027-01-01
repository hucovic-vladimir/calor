import { addDays, weekdayOf } from "../dates.ts";
import { EVERY_DAY } from "../habits/habits.ts";
import type { CardioKind, PlannedWorkout, Workout, WorkoutPlan } from "../types.ts";
import { withMoreMinutes } from "./cardio.ts";
import { addSets, noSets, type MuscleSets } from "./plan.ts";
import { findExercise } from "./exercises.ts";

/** The Monday of that week. */
export const weekStart = (day: string): string => addDays(day, 1 - weekdayOf(day));

/** "before" is a day before the plan had these training days. */
export type DayState = "done" | "started" | "today" | "missed" | "later" | "before";

/** Strength training or cardio. A day can have one of each. */
type Planned = { weekday: number } & ({ planned: PlannedWorkout; cardio: null } | { planned: null; cardio: CardioKind });

export type WeekItem = Planned & { day: string; state: DayState; workout: Workout | undefined };

/** Everything planned for a week, in order. Cardio comes after strength training, which it would tire (see `suggestDays`). */
const plannedItems = ({ workouts, answers }: WorkoutPlan): Planned[] =>
  EVERY_DAY.flatMap((weekday): Planned[] => [
    ...workouts.filter((workout) => workout.weekday === weekday).map((planned) => ({ weekday, planned, cardio: null })),
    ...answers.cardio.filter(({ weekdays }) => weekdays.includes(weekday)).map((cardio) => ({ weekday, planned: null, cardio })),
  ]);

/** Workouts can be done on any day of the week they were planned for. Any cardio counts, whatever was planned. */
const workoutFor = (item: Planned, monday: string, workouts: Workout[]): Workout | undefined => {
  const found = workouts.filter(
    ({ plannedFor, date, cardio }) =>
      plannedFor === item.weekday && (cardio === null) === (item.cardio === null) && weekStart(date) === monday,
  );
  return found.find(({ finishedAt }) => finishedAt !== null) ?? found[0];
};

export function weekOf(plan: WorkoutPlan, workouts: Workout[], today: string): WeekItem[] {
  const monday = weekStart(today);
  return plannedItems(plan).map((item) => {
    const day = addDays(monday, item.weekday - 1);
    const workout = workoutFor(item, monday, workouts);
    return { ...item, day, workout, state: stateOf(day, workout, plan, today) };
  });
}

function stateOf(day: string, workout: Workout | undefined, { daysFrom }: WorkoutPlan, today: string): DayState {
  if (workout) return workout.finishedAt === null ? "started" : "done";
  if (day === today) return "today";
  if (day > today) return "later";
  return day < daysFrom ? "before" : "missed";
}

/** The sets done in that week, by muscle. */
export function setsInWeek(workouts: Workout[], today: string): MuscleSets {
  const monday = weekStart(today);
  const total = noSets();
  for (const { date, exercises } of workouts) {
    if (weekStart(date) !== monday) continue;
    for (const { exerciseId, sets } of exercises) addSets(total, findExercise(exerciseId), sets.filter(({ done }) => done).length);
  }
  return total;
}

/** Days with anything planned, sorted. */
export const trainingDays = (plan: WorkoutPlan): number[] => [...new Set(plannedItems(plan).map(({ weekday }) => weekday))];

/** The day a workout was planned for, in the week it was done. `null` if it wasn't planned. */
export const plannedDay = ({ plannedFor, date }: Workout): string | null =>
  plannedFor === null ? null : addDays(weekStart(date), plannedFor - 1);

/** Whether everything planned for a day is done, wherever in the week it was done. */
export function isDayComplete(plan: WorkoutPlan, workouts: Workout[], day: string): boolean {
  const weekday = weekdayOf(day);
  const planned = plannedItems(plan).filter((item) => item.weekday === weekday);
  return planned.length > 0 && planned.every((item) => workoutFor(item, weekStart(day), workouts)?.finishedAt);
}

/**
 * The next step up for someone who wants to lose weight, and did all their cardio last week. Studies see clearly
 * more effect from about 150 minutes a week (Jayedi 2024, 10.1001/jamanetworkopen.2024.52185). The speed is our own
 * choice. Once the plan has more minutes than last week, there is nothing to suggest until they are done too.
 */
export function moreCardio(plan: WorkoutPlan, workouts: Workout[], today: string): CardioKind[] | null {
  const { goal, cardio } = plan.answers;
  if (goal !== "lose" || cardio.length === 0) return null;
  const lastWeek = addDays(weekStart(today), -7);
  const allDone = plannedItems(plan).every((item) => {
    if (!item.cardio) return true;
    const done = workoutFor(item, lastWeek, workouts)?.cardio;
    return done && done.minutes >= item.cardio.minutes;
  });
  return allDone ? withMoreMinutes(cardio) : null;
}
