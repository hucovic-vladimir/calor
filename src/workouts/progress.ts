import type { LoggedExercise, LoggedSet, Place, Workout } from "../types.ts";
import type { Exercise } from "./exercise.ts";
import { findExercise } from "./exercises.ts";
import { canDo, weightsFor, type Weights } from "./weights.ts";

/*
 * First more repetitions, then more weight. Both work about equally well (Plotkin 2022, doi:10.7717/peerj.14142),
 * and sets of up to 30 repetitions still build muscle if they are hard (Schoenfeld 2021, doi:10.3390/sports9020032).
 * The exact steps are our own choice.
 */

/** With more than this, the weight is too light to be useful. */
const MAX_REPS = 30;
const MAX_HOLD_SECONDS = 90;
/** Smaller steps than this aren't worth changing plates for. */
const MIN_STEP = 1.025;
const LIGHTER = 0.9;

/** What to fill in, and what to tell the user. */
export type Suggestion = {
  kg: number | null;
  /** For each set. `null` if there is nothing to go by. */
  counts: (number | null)[];
  text: string;
  /** The id of an exercise to move on to. */
  harder?: string;
};

type DoneSet = { kg: number | null; count: number };
const doneSets = ({ sets }: LoggedExercise): DoneSet[] =>
  sets.flatMap(({ kg, count, done }: LoggedSet) => (done && count ? [{ kg, count }] : []));

/** The weight that could be lifted once, by the Epley formula. Good enough to compare sets with. */
export const estimateMax = (kg: number, count: number): number => kg * (1 + Math.min(count, MAX_REPS) / 30);

const repsWith = (kg: number, { kg: lifted, count }: { kg: number; count: number }): number =>
  Math.floor(30 * (estimateMax(lifted, count) / kg - 1) + 1e-6);

/** Every time the exercise was done, newest first. */
export function historyOf(exerciseId: string, workouts: Workout[]): { workout: Workout; exercise: LoggedExercise }[] {
  return workouts
    .filter(({ finishedAt }) => finishedAt !== null)
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
    .flatMap((workout) =>
      workout.exercises
        .filter((exercise) => exercise.exerciseId === exerciseId && doneSets(exercise).length > 0)
        .map((exercise) => ({ workout, exercise })),
    );
}

const clamp = (value: number, [min, max]: [number, number]): number => Math.max(min, Math.min(max, value));
const formatKg = (kg: number): string => `${kg.toLocaleString("en-GB", { maximumFractionDigits: 2 })} kg`;

/** For example "60 kg × 10, 9, 8", or "12, 12, 10" without a weight. */
export function describeSets(exercise: LoggedExercise): string {
  const parts: { kg: number | null; counts: number[] }[] = [];
  for (const { kg, count } of doneSets(exercise)) {
    if (parts.at(-1)?.kg === kg) parts.at(-1)!.counts.push(count);
    else parts.push({ kg, counts: [count] });
  }
  const unit = findExercise(exercise.exerciseId)?.held ? " s" : "";
  return parts.map(({ kg, counts }) => `${kg ? `${formatKg(kg)} × ` : ""}${counts.map((count) => `${count}${unit}`).join(", ")}`).join(", ");
}

/** The weight used in most sets, or the heavier one of two. */
function mainWeight(sets: DoneSet[]): number | null {
  const counts = new Map<number | null, number>();
  for (const { kg } of sets) counts.set(kg, (counts.get(kg) ?? 0) + 1);
  return [...counts].sort(([a, countA], [b, countB]) => countB - countA || (b ?? 0) - (a ?? 0))[0]![0];
}

function heavierThan(kg: number, weights: Weights): number | null {
  if (Array.isArray(weights)) return weights.find((other) => other >= kg * MIN_STEP && other > kg) ?? weights.find((other) => other > kg) ?? null;
  return weights !== null && weights !== "any" ? kg + weights.step : null;
}

function lighterThan(kg: number, weights: Weights): number | null {
  if (Array.isArray(weights)) return weights.findLast((other) => other <= kg * LIGHTER) ?? null;
  if (weights === null || weights === "any") return null;
  const lower = Math.floor((kg * LIGHTER) / weights.step) * weights.step;
  return lower > 0 ? lower : null;
}

type Target = { sets: number; range: [min: number, max: number] };

/** What the user doesn't want to do, from the plan. */
export type Limits = { hidden: string[]; easyOn: string[] };
const NO_LIMITS: Limits = { hidden: [], easyOn: [] };

/** The next harder version that can be done there, or `undefined`. */
function findHarder(exercise: Exercise, place: Place | undefined, { hidden, easyOn }: Limits): string | undefined {
  for (let next = findExercise(exercise.harder ?? ""); next; next = findExercise(next.harder ?? "")) {
    const isWanted = !hidden.includes(next.id) && !next.hardOn?.some((joint) => easyOn.includes(joint));
    if (isWanted && (!place || canDo(next, place))) return next.id;
  }
  return undefined;
}

/** What to do this time. `history` has the newest first. Without a place, any weight counts as possible. */
export function suggestSets(
  exercise: Exercise,
  target: Target,
  place: Place | undefined,
  history: LoggedExercise[],
  limits: Limits = NO_LIMITS,
): Suggestion {
  const harder = findHarder(exercise, place, limits);
  const { range } = target;
  const [min, max] = range;
  const weights = place ? weightsFor(exercise.load, place) : "any";
  const each = (count: number | null) => Array.from({ length: target.sets }, () => count);
  const last = history[0];
  if (!last) return { kg: null, counts: each(null), text: firstTime(exercise, range, weights) };

  const sets = doneSets(last);
  const kg = mainWeight(sets);
  const atWeight = sets.filter((set) => set.kg === kg);
  const lowest = Math.min(...atWeight.map(({ count }) => count));
  const again = Array.from({ length: target.sets }, (_, index) => atWeight[index]?.count ?? lowest);
  const lastTime = `Last time: ${describeSets(last)}.`;
  // One set less than planned still counts.
  const reachedTop = lowest >= max && atWeight.length >= Math.max(1, last.sets.length - 1);

  if (!kg) return withoutWeight({ exercise, harder, range, weights, reachedTop, lowest, again, lastTime, each });

  if (Array.isArray(weights) && weights.length > 0 && !weights.includes(kg)) {
    const here = weights.findLast((other) => other < kg) ?? weights[0]!;
    const count = clamp(repsWith(here, { kg, count: lowest }), [1, MAX_REPS]);
    return { kg: here, counts: each(count), text: `${lastTime} You don't have ${formatKg(kg)} here, so this is the closest.` };
  }

  if (reachedTop) {
    const next = heavierThan(kg, weights);
    if (next !== null) {
      const expected = repsWith(next, { kg, count: lowest });
      if (expected >= min) return { kg: next, counts: each(clamp(expected, range)), text: `${lastTime} Time for more weight.` };
      const needed = Math.ceil(30 * ((next * (1 + min / 30)) / kg - 1) - 1e-6);
      if (needed <= MAX_REPS) {
        return { kg, counts: again, text: `${lastTime} Your next weight is ${formatKg(next)}. Get to ${needed} reps in every set first.` };
      }
    }
    if (lowest < MAX_REPS) {
      const reason = next === null && Array.isArray(weights) ? "You have nothing heavier here, so" : "Now";
      return { kg, counts: again, text: `${lastTime} ${reason} do more reps, up to ${MAX_REPS}.` };
    }
    if (next !== null) return { kg: next, counts: each(min), text: `${lastTime} Time for more weight.` };
    return { kg, counts: again, text: `${lastTime} This is light for you now.${harder ? "" : " Go slower to make it harder."}`, ...(harder && { harder }) };
  }

  const previous = history[1] && doneSets(history[1]).filter((set) => set.kg === kg);
  const missedTwice = lowest < min && previous && previous.length > 0 && Math.min(...previous.map(({ count }) => count)) < min;
  const lighter = missedTwice ? lighterThan(kg, weights) : null;
  if (lighter !== null) {
    const count = clamp(repsWith(lighter, { kg, count: lowest }), range);
    return { kg: lighter, counts: each(count), text: `${lastTime} That was under ${min} twice in a row, so go a bit lighter.` };
  }
  return { kg, counts: again, text: `${lastTime} ${lowest < min ? `Try to get to ${min} in every set.` : "Try one more rep in one of the sets."}` };
}

function firstTime({ load, held }: Exercise, [min, max]: [number, number], weights: Weights): string {
  if (held) return `Hold it for ${min} to ${max} seconds. Stop when your position slips.`;
  if (load === "band") return `Use a band that makes the last of ${min} to ${max} reps hard.`;
  if (weights === null || load === "body-plus") return `Do as many as you can with good form, up to ${max}.`;
  return `First time: take a weight you could lift about ${max + 2} times, and stop at ${max}.`;
}

type WithoutWeight = {
  exercise: Exercise;
  harder: string | undefined;
  range: [number, number];
  weights: Weights;
  reachedTop: boolean;
  lowest: number;
  again: number[];
  lastTime: string;
  each: (count: number) => (number | null)[];
};

function withoutWeight({ exercise, harder, range: [min, max], weights, reachedTop, lowest, again, lastTime, each }: WithoutWeight): Suggestion {
  const { load, held } = exercise;
  if (!reachedTop) return { kg: null, counts: again, text: `${lastTime} ${held ? "Try to hold one set a bit longer." : "Try one more rep in one of the sets."}` };
  if (load === "band") return { kg: null, counts: each(min), text: `${lastTime} Use a stronger band, or hold it shorter.` };
  const lightest = load === "body-plus" && Array.isArray(weights) ? weights[0] : undefined;
  if (lightest !== undefined) return { kg: lightest, counts: each(min), text: `${lastTime} Time to add weight.` };
  if (load === "body-plus" && weights === "any") return { kg: null, counts: each(min), text: `${lastTime} Time to add weight.` };
  const limit = held ? MAX_HOLD_SECONDS : MAX_REPS;
  if (harder) return { kg: null, counts: again, text: `${lastTime} You're ready for something harder.`, harder };
  if (lowest < limit) return { kg: null, counts: again, text: `${lastTime} Now go beyond ${max}, up to ${limit}${held ? " seconds" : ""}.` };
  return { kg: null, counts: again, text: `${lastTime} Go slower to make it harder.` };
}

/** The best set of one time: the estimated maximum with a weight, or the most repetitions or seconds without. */
export function bestOf(exercise: LoggedExercise): { value: number; kg: number | null; count: number } | null {
  const sets = doneSets(exercise);
  const weighted = sets.some(({ kg }) => kg);
  const scored = sets
    .filter(({ kg }) => !weighted || kg)
    .map(({ kg, count }) => ({ kg, count, value: kg ? estimateMax(kg, count) : count }));
  return scored.sort((a, b) => b.value - a.value)[0] ?? null;
}
