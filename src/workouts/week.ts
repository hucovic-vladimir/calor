import { addDays, weekdayOf } from "../dates.ts";
import { EVERY_DAY } from "../habits/habits.ts";
import type { PlannedWorkout, Workout, WorkoutPlan } from "../types.ts";
import { addSets, noSets, type MuscleSets } from "./plan.ts";
import { findExercise } from "./exercises.ts";

/** The Monday of that week. */
export const weekStart = (day: string): string => addDays(day, 1 - weekdayOf(day));

/** "before" is a day before the plan had these training days. */
export type DayState = "done" | "started" | "today" | "missed" | "later" | "before";

export type WeekItem = { planned: PlannedWorkout; day: string; state: DayState; workout: Workout | undefined };

/** Workouts can be done on any day of the week they were planned for. */
const workoutFor = (weekday: number, monday: string, workouts: Workout[]): Workout | undefined => {
  const found = workouts.filter(({ plannedFor, date, cardio }) => plannedFor === weekday && !cardio && weekStart(date) === monday);
  return found.find(({ finishedAt }) => finishedAt !== null) ?? found[0];
};

export function weekOf(plan: WorkoutPlan, workouts: Workout[], today: string): WeekItem[] {
  const monday = weekStart(today);
  return plan.workouts.map((planned) => {
    const day = addDays(monday, planned.weekday - 1);
    const workout = workoutFor(planned.weekday, monday, workouts);
    return { planned, day, workout, state: stateOf(day, workout, plan, today) };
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
export const trainingDays = ({ workouts, answers }: WorkoutPlan): number[] =>
  EVERY_DAY.filter(
    (weekday) => workouts.some((workout) => workout.weekday === weekday) || answers.cardio.some(({ weekdays }) => weekdays.includes(weekday)),
  );

/** The day a workout was planned for, in the week it was done. `null` if it wasn't planned. */
export const plannedDay = ({ plannedFor, date }: Workout): string | null =>
  plannedFor === null ? null : addDays(weekStart(date), plannedFor - 1);

/** Whether everything planned for a day is done, wherever in the week it was done. */
export function isDayComplete(plan: WorkoutPlan, workouts: Workout[], day: string): boolean {
  const weekday = weekdayOf(day);
  const monday = weekStart(day);
  const planned = plan.workouts.filter((workout) => workout.weekday === weekday);
  return planned.length > 0 && planned.every(() => workoutFor(weekday, monday, workouts)?.finishedAt);
}
