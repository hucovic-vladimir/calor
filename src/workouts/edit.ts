import type { Place, PlannedExercise, WorkoutPlan } from "../types.ts";
import type { Exercise } from "./exercise.ts";
import { findExercise } from "./exercises.ts";
import { withoutExercise } from "./log.ts";
import { alternatives, replaceExercise } from "./plan.ts";
import { canDo } from "./weights.ts";

/** False if the equipment for a planned exercise is gone. */
export const isPossible = (plan: WorkoutPlan, places: Place[]): boolean =>
  plan.workouts.every(({ placeId, exercises }) => {
    const place = places.find(({ id }) => id === placeId);
    return (
      place !== undefined &&
      exercises.every(({ exerciseId }) => {
        const exercise = findExercise(exerciseId);
        return !exercise || canDo(exercise, place);
      })
    );
  });

const changeDay = (plan: WorkoutPlan, weekday: number, change: (exercises: PlannedExercise[]) => PlannedExercise[]): WorkoutPlan => ({
  ...plan,
  workouts: plan.workouts.map((workout) => (workout.weekday === weekday ? { ...workout, exercises: change(workout.exercises) } : workout)),
});

/** On one weekday. Another day with the same exercise keeps it. */
export const swapInPlan = (plan: WorkoutPlan, weekday: number, from: string, to: Exercise, place: Place): WorkoutPlan =>
  changeDay(plan, weekday, (exercises) =>
    exercises.map((planned) => (planned.exerciseId === from ? replaceExercise(planned, to, place, plan.answers) : planned)),
  );

export const removeFromPlan = (plan: WorkoutPlan, weekday: number, exerciseId: string): WorkoutPlan =>
  changeDay(plan, weekday, (exercises) => withoutExercise(exercises, exercises.findIndex((planned) => planned.exerciseId === exerciseId)));

/** Never suggests it again. Every day that has it gets the best other one, or goes without. */
export function hideExercise(plan: WorkoutPlan, exercise: Exercise, places: Place[]): WorkoutPlan {
  const hidden = [...new Set([...plan.hidden, exercise.id])];
  let next: WorkoutPlan = { ...plan, hidden };
  for (const { weekday, placeId, exercises } of plan.workouts) {
    if (!exercises.some(({ exerciseId }) => exerciseId === exercise.id)) continue;
    const place = places.find(({ id }) => id === placeId);
    const { same, similar } = place ? alternatives(exercise, place, plan.answers, hidden) : { same: [], similar: [] };
    const other = [...same, ...similar].find(({ id }) => !exercises.some(({ exerciseId }) => exerciseId === id));
    next = place && other ? swapInPlan(next, weekday, exercise.id, other, place) : removeFromPlan(next, weekday, exercise.id);
  }
  return next;
}
