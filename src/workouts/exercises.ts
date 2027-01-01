import { CORE } from "./exercises/core.ts";
import { LEGS } from "./exercises/legs.ts";
import { PULL } from "./exercises/pull.ts";
import { PUSH } from "./exercises/push.ts";
import type { Exercise } from "./exercise.ts";

/** Written for this app. The order matters: with the same rank, the earlier one is chosen. */
export const EXERCISES: Exercise[] = [...LEGS, ...PUSH, ...PULL, ...CORE];

const byId = new Map(EXERCISES.map((exercise) => [exercise.id, exercise]));

/** `undefined` for an id from a newer version of the app, for example from an import. */
export const findExercise = (id: string): Exercise | undefined => byId.get(id);
