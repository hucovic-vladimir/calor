import { dayName } from "../habits/habits.ts";
import type { LoggedCardio, PlannedExercise, Workout } from "../types.ts";
import { ZONES } from "./cardio.ts";
import { MUSCLES, type Exercise, type Muscle } from "./exercise.ts";
import { findExercise } from "./exercises.ts";
import { countSetsDone, minutesOf } from "./log.ts";
import type { Gap } from "./plan.ts";
import type { WeekItem } from "./week.ts";

/** Halves come from muscles that only help. */
export const formatSets = (sets: number): string => sets.toLocaleString("en-GB", { maximumFractionDigits: 1 });

/** For example "6–12 reps", or "20–45 seconds on each side". */
export function describeRange({ exerciseId, range: [min, max] }: Pick<PlannedExercise, "exerciseId" | "range">): string {
  const exercise = findExercise(exerciseId);
  return `${min}–${max} ${exercise?.held ? "seconds" : "reps"}${exercise?.perSide ? " on each side" : ""}`;
}

/** For example "3 × 6–12". */
export const describeTarget = ({ exerciseId, range: [min, max] }: PlannedExercise, sets: number): string =>
  `${sets} × ${min}–${max}${findExercise(exerciseId)?.held ? " s" : ""}`;

/** Draws a line beside two exercises that alternate. */
export function pairClass(exercises: { paired?: boolean }[], index: number): string | undefined {
  if (exercises[index]?.paired) return "pair-first";
  return exercises[index - 1]?.paired ? "pair-second" : undefined;
}

/** For example "90 s" or "2 min". */
export const describeRest = (seconds: number): string => (seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`);

/** For example "1:05". */
export const formatCountdown = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const list = (muscles: Muscle[]): string => muscles.map((muscle) => MUSCLES[muscle].toLowerCase()).join(", ");

/** For example "Chest, and also triceps, shoulders". */
export function describeMuscles({ muscles, helpers }: Exercise): string {
  const text = helpers.length > 0 ? `${list(muscles)}, and also ${list(helpers)}` : list(muscles);
  return text[0]!.toUpperCase() + text.slice(1);
}

export function describeState({ state, workout }: WeekItem): string {
  switch (state) {
    case "done":
      return "Done";
    case "started":
      return workout ? `${countSetsDone(workout).done} of ${countSetsDone(workout).of} sets` : "Started";
    case "today":
      return "Today";
    case "missed":
      return "Missed";
    case "later":
    case "before":
      return "";
  }
}

/** For example "30 min, zone 2", or "40 min, 4 × 4 min in zone 5". */
export function describeCardio({ zone, minutes, intervals }: LoggedCardio): string {
  return intervals ? `${minutes} min, ${intervals.count} × ${intervals.workMinutes} min in zone ${zone}` : `${minutes} min, zone ${zone}`;
}

/** For example "Zone 2, easy". */
export const describeZone = (zone: LoggedCardio["zone"]): string => `Zone ${zone}, ${ZONES[zone].label.toLowerCase()}`;

/** For example "18 sets, 54 min". */
export function describeWorkout(workout: Workout): string {
  if (workout.cardio) return describeCardio(workout.cardio);
  const { done } = countSetsDone(workout);
  return `${done} ${done === 1 ? "set" : "sets"}, ${minutesOf(workout)} min`;
}

export function describeGaps(gaps: Gap[]): string[] {
  const names = (reason: Gap["reason"]) => gaps.filter((gap) => gap.reason === reason).map(({ muscle }) => muscle);
  const [time, equipment] = [names("time"), names("equipment")];
  return [
    ...(time.length > 0
      ? [`There isn't enough time for at least 4 weekly sets for: ${list(time)}. More minutes or days would fix that.`]
      : []),
    ...(equipment.length > 0
      ? [`With your equipment and what you go easy on, there isn't enough to do for: ${list(equipment)}.`]
      : []),
  ];
}

/** For example "Mon, Wed". */
export const listDays = (weekdays: number[]): string => weekdays.map(dayName).join(", ");

/** Opened only when the user taps it. */
export const videoUrl = ({ name }: Pick<Exercise, "name">): string =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise technique`)}`;
