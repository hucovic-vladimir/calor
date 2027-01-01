import { addDays, localDay } from "../dates.ts";
import type { LoggedCardio, LoggedExercise, LoggedSet, Place, PlannedExercise, PlannedWorkout, Workout, WorkoutPlan } from "../types.ts";
import { activityName } from "./cardio.ts";
import type { Exercise } from "./exercise.ts";
import { findExercise } from "./exercises.ts";
import { setsOn } from "./plan.ts";
import { historyOf, suggestSets, type Suggestion } from "./progress.ts";
import { weekStart } from "./week.ts";
import { weightsFor } from "./weights.ts";

/** For what is left of a pair. */
const REST_ALONE = 90;
/** A workout that wasn't touched for this long was forgotten, not going on. */
const FORGOTTEN_MINUTES = 60;

export type Position = { exercise: number; set: number };

/** What to do today, from the times before. `undefined` for an exercise this version doesn't know. */
export function suggestFor(
  planned: Pick<PlannedExercise, "exerciseId" | "range">,
  sets: number,
  place: Place | undefined,
  workouts: Workout[],
  plan?: WorkoutPlan | null,
): Suggestion | undefined {
  const exercise = findExercise(planned.exerciseId);
  if (!exercise) return undefined;
  const history = historyOf(planned.exerciseId, workouts).map((item) => item.exercise);
  const limits = plan ? { hidden: plan.hidden, easyOn: plan.answers.easyOn } : undefined;
  return suggestSets(exercise, { sets, range: planned.range }, place, history, limits);
}

/** With the sets filled in. */
export function toLogged(planned: PlannedExercise, sets: number, place: Place | undefined, workouts: Workout[]): LoggedExercise {
  const suggestion = suggestFor(planned, sets, place, workouts);
  return {
    ...planned,
    name: findExercise(planned.exerciseId)?.name ?? planned.exerciseId,
    sets: Array.from({ length: sets }, (_, index) => ({
      kg: suggestion?.kg ?? null,
      count: suggestion?.counts[index] ?? null,
      done: false,
    })),
  };
}

const emptyWorkout = (name: string, placeId: string | null, now: Date): Workout => ({
  id: crypto.randomUUID(),
  date: localDay(now),
  name,
  plannedFor: null,
  placeId,
  startedAt: now.toISOString(),
  finishedAt: null,
  exercises: [],
  cardio: null,
  updatedAt: now.toISOString(),
});

export function startPlanned(planned: PlannedWorkout, plan: WorkoutPlan, place: Place | undefined, workouts: Workout[], now: Date): Workout {
  const day = localDay(now);
  return {
    ...emptyWorkout(planned.name, planned.placeId, now),
    plannedFor: planned.weekday,
    exercises: planned.exercises.map((exercise) => toLogged(exercise, setsOn(exercise, plan, day), place, workouts)),
  };
}

/** Without a plan. Exercises are added one by one. */
export const startEmpty = (placeId: string | null, now: Date): Workout => emptyWorkout("Workout", placeId, now);

/** Cardio is logged when it's over, today or the day before. */
export function toWorkout(cardio: LoggedCardio, plannedFor: number | null, day: string, now: Date): Workout {
  const end = new Date(now);
  if (day !== localDay(now)) end.setDate(end.getDate() - 1);
  return {
    ...emptyWorkout(activityName(cardio.activity), null, now),
    date: day,
    plannedFor,
    startedAt: new Date(end.getTime() - cardio.minutes * 60_000).toISOString(),
    finishedAt: end.toISOString(),
    cardio,
  };
}

/** The days cardio can be logged for. Planned cardio counts for its week, so the days of another week aren't offered. */
export function daysToLog(isPlanned: boolean, today: string): string[] {
  const yesterday = addDays(today, -1);
  return isPlanned && weekStart(yesterday) !== weekStart(today) ? [today] : [today, yesterday];
}

const changeExercise = (workout: Workout, index: number, change: (exercise: LoggedExercise) => LoggedExercise): Workout => ({
  ...workout,
  exercises: workout.exercises.map((exercise, other) => (other === index ? change(exercise) : exercise)),
});

/** A new weight also goes to the sets after it, because most people stay with it. */
export function changeKg(workout: Workout, at: Position, kg: number | null): Workout {
  return changeExercise(workout, at.exercise, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set, index) => (index === at.set || (index > at.set && !set.done) ? { ...set, kg } : set)),
  }));
}

export function changeCount(workout: Workout, at: Position, count: number | null): Workout {
  return changeExercise(workout, at.exercise, (exercise) => ({
    ...exercise,
    sets: exercise.sets.map((set, index) => (index === at.set ? { ...set, count } : set)),
  }));
}

/** Checks a set off, or the other way round. While the workout is going on, the rest starts. */
export function checkSet(workout: Workout, at: Position, done: boolean, now: Date): Workout {
  const next = changeExercise(workout, at.exercise, (exercise) => {
    const { count } = exercise.sets[at.set]!;
    return {
      ...exercise,
      sets: exercise.sets.map((set, index) => {
        if (index === at.set) return { ...set, done };
        // The first time, this set is the best guess for the next ones.
        return done && index > at.set && !set.done && set.count === null ? { ...set, count } : set;
      }),
    };
  });
  delete next.restUntil;
  if (done && workout.finishedAt === null && nextSet(next)) {
    const { restSeconds } = workout.exercises[at.exercise]!;
    next.restUntil = new Date(now.getTime() + restSeconds * 1000).toISOString();
  }
  return next;
}

export function addSet(workout: Workout, index: number): Workout {
  return changeExercise(workout, index, (exercise) => {
    const last: LoggedSet = exercise.sets.at(-1) ?? { kg: null, count: null, done: false };
    return { ...exercise, sets: [...exercise.sets, { ...last, done: false }] };
  });
}

/** Takes away the last set that isn't done. */
export function removeSet(workout: Workout, index: number): Workout {
  return changeExercise(workout, index, (exercise) => {
    const last = exercise.sets.findLastIndex(({ done }) => !done);
    return { ...exercise, sets: exercise.sets.filter((_, other) => other !== last) };
  });
}

/** Undoes a pair, so that both are done on their own. */
function unpaired<T extends PlannedExercise | LoggedExercise>({ paired, ...exercise }: T): Omit<T, "paired"> {
  return { ...exercise, restSeconds: Math.max(exercise.restSeconds, REST_ALONE) };
}

/** Takes an exercise out of a list, and its partner out of the pair. */
export function withoutExercise<T extends PlannedExercise | LoggedExercise>(exercises: T[], index: number): T[] {
  const partner = exercises[index]?.paired ? index + 1 : exercises[index - 1]?.paired ? index - 1 : -1;
  return exercises.flatMap((exercise, other) => (other === index ? [] : [other === partner ? (unpaired(exercise) as T) : exercise]));
}

export const addExercise = (workout: Workout, exercise: LoggedExercise): Workout => ({
  ...workout,
  exercises: [...workout.exercises, exercise],
});

/** Sets that are done already stay, as an exercise of their own. */
export function swapLogged(workout: Workout, index: number, next: LoggedExercise): Workout {
  const current = workout.exercises[index]!;
  const done = current.sets.filter((set) => set.done);
  if (done.length === 0) return changeExercise(workout, index, () => next);
  const left = Math.max(1, current.sets.length - done.length);
  const [before, after] = [workout.exercises.slice(0, index), workout.exercises.slice(index + 1)];
  const { paired: _, ...finished } = current;
  return { ...workout, exercises: [...before, { ...finished, sets: done }, { ...next, sets: next.sets.slice(0, left) }, ...after] };
}

/** The order of sets: those of a pair alternate. */
function order(exercises: LoggedExercise[]): Position[] {
  const positions: Position[] = [];
  for (let index = 0; index < exercises.length; index++) {
    const group = exercises[index]!.paired && exercises[index + 1] ? [index, index + 1] : [index];
    const rounds = Math.max(...group.map((item) => exercises[item]!.sets.length));
    for (let set = 0; set < rounds; set++) {
      for (const exercise of group) if (exercises[exercise]!.sets[set]) positions.push({ exercise, set });
    }
    index += group.length - 1;
  }
  return positions;
}

/** `undefined` when everything is done. */
export const nextSet = ({ exercises }: Workout): Position | undefined =>
  order(exercises).find(({ exercise, set }) => !exercises[exercise]!.sets[set]!.done);

export function countSetsDone({ exercises }: Workout): { done: number; of: number } {
  const sets = exercises.flatMap((exercise) => exercise.sets);
  return { done: sets.filter(({ done }) => done).length, of: sets.length };
}

/** The time of the last change, if finishing it was forgotten. */
export function finishTime({ updatedAt }: Workout, now: Date): string {
  const minutes = (now.getTime() - Date.parse(updatedAt)) / 60_000;
  return minutes > FORGOTTEN_MINUTES ? updatedAt : now.toISOString();
}

/** Without the sets and exercises that weren't done. */
export function finished(workout: Workout, now: Date): Workout {
  const { restUntil: _, ...rest } = workout;
  let exercises = workout.exercises;
  for (let index = exercises.length - 1; index >= 0; index--) {
    if (!exercises[index]!.sets.some(({ done }) => done)) exercises = withoutExercise(exercises, index);
  }
  return {
    ...rest,
    finishedAt: finishTime(workout, now),
    exercises: exercises.map((exercise) => ({ ...exercise, sets: exercise.sets.filter(({ done }) => done) })),
  };
}

export const minutesOf = ({ startedAt, finishedAt, cardio }: Workout): number =>
  cardio ? cardio.minutes : finishedAt === null ? 0 : Math.max(1, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 60_000));

/** What the weight column is for, or `null` if there's nothing to fill in. */
export function kgLabel(exercise: Exercise | undefined, place: Place | undefined, sets: LoggedSet[]): string | null {
  if (!exercise) return sets.some(({ kg }) => kg !== null) ? "kg" : null;
  const { load } = exercise;
  if (load === "body" || load === "band") return null;
  if (load === "pair" || load === "kettlebell-pair") return "kg each";
  if (load === "barbell" || load === "ez-bar" || load === "trap-bar") return "kg with bar";
  if (load !== "body-plus") return "kg";
  return (place && weightsFor(load, place) !== null) || sets.some(({ kg }) => kg !== null) ? "kg added" : null;
}

/** Whether a set can't be checked off without a weight. */
export const needsKg = (exercise: Exercise | undefined): boolean =>
  exercise !== undefined && !["body", "band", "body-plus", "object"].includes(exercise.load);
