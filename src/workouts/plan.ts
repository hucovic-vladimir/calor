import type { Place, PlanAnswers, PlannedExercise, PlannedWorkout, WorkoutPlan } from "../types.ts";
import { daysBetween } from "../dates.ts";
import { ALL_MUSCLES, type Exercise, type Joint, type Movement, type Muscle } from "./exercise.ts";
import { EXERCISES, findExercise } from "./exercises.ts";
import { canDo, isLight } from "./weights.ts";

/*
 * Studies behind the numbers:
 * - ACSM 2026, doi:10.1249/mss.0000000000003897: 10 or more weekly sets per muscle for growth. For strength,
 *   80% of the maximum or more, 2 to 3 sets, at least twice a week, early in the workout.
 * - Pelland 2026, doi:10.1007/s40279-025-02344-w: counting a set as half for muscles that only help fits the data best.
 * - Iversen 2021, doi:10.1007/s40279-021-01490-1: at least 4 weekly sets when time is short, and big movements first.
 * - Remmert 2026, doi:10.1007/s40279-026-02590-6: past about 11 sets in one workout, more growth is hard to detect.
 * - Singer 2024, doi:10.3389/fspor.2024.1429789: resting over 60 seconds helps a little, over 90 no further.
 * - Zhang 2025, doi:10.1007/s40279-025-02176-8: alternating opposite muscles saves time at the same result.
 * - Ramos-Campo 2024, doi:10.1519/jsc.0000000000004774: full body or split makes no difference.
 *
 * Everything else here is our own choice within that: the exact targets, which exercise comes first, and the times.
 */

type Goal = PlanAnswers["goal"];

export const GOAL_LABELS: Record<Goal, string> = {
  lose: "Lose weight",
  gain: "Gain muscle",
  recomposition: "Recomposition",
  strength: "Get stronger",
  fit: "Stay fit",
};

export const FOCUS_AREAS = {
  chest: { label: "Chest", muscles: ["chest"] },
  back: { label: "Back", muscles: ["back"] },
  shoulders: { label: "Shoulders", muscles: ["shoulders"] },
  arms: { label: "Arms", muscles: ["biceps", "triceps"] },
  core: { label: "Core", muscles: ["core"] },
  glutes: { label: "Glutes", muscles: ["glutes"] },
  legs: { label: "Legs", muscles: ["quads", "hamstrings"] },
  calves: { label: "Calves", muscles: ["calves"] },
} as const satisfies Record<string, { label: string; muscles: Muscle[] }>;
export type FocusArea = keyof typeof FOCUS_AREAS;
export const MAX_FOCUS = 3;

export const MIN_WEEKLY_SETS = 4;
export const MAX_SETS_PER_WORKOUT = 11;
const WEEKLY_SETS: Record<Goal, number> = { gain: 10, recomposition: 10, strength: 8, lose: 8, fit: 6 };
const EXTRA_SETS_WHEN_TRAINED = 2;
const FOCUS_FACTOR = 1.5;

/** When time is short, focus areas come first, and these wait. */
const FOCUS_PRIORITY = 1.6;
const LESS_URGENT: Muscle[] = ["calves", "core"];
const LESS_URGENT_PRIORITY = 0.6;

const FIRST_SETS = 2;
const MAX_SETS = 4;
/** A fourth set is worth less than a set of something else. */
const FOURTH_SET_VALUE = 0.6;
/** The fuller a day is, the less another set there is worth, so that the days get about equally long. */
const FULL_DAY_PENALTY = 0.25;
/** Every workout has at least these first movements, whatever the weekly sets are. */
const BASE_MOVEMENTS = 3;
/** Heavy lifts at the start of a workout when the goal is strength. */
const HEAVY_LIFTS = 2;
const HEAVY_SETS = 3;
/** So that beginners aren't too sore in the first weeks. */
const EASY_START_DAYS = 14;
const EASY_START_SETS = 2;

const REP_SECONDS = 3.5;
const CHANGE_SECONDS = 60;
const WARM_UP_SECONDS = 240;
/** For lighter sets before a heavy lift. */
const HEAVY_WARM_UP_SECONDS = 120;
const HEAVY_REST = 180;
const PAIRED_REST = 60;

type Split = { name: string; movements: Movement[] };

/** The most important movement first. What doesn't fit the time is left out from the end. */
const FULL: Split[] = [
  { name: "Full body", movements: ["squat", "press-flat", "row", "hinge", "pulldown", "lateral-raise", "curl", "triceps", "leg-curl", "calf", "core-front"] },
  { name: "Full body", movements: ["hinge", "press-overhead", "pulldown", "lunge", "press-incline", "row", "triceps", "curl", "leg-extension", "core-side", "calf"] },
  { name: "Full body", movements: ["lunge", "press-incline", "row", "hip-thrust", "pulldown", "lateral-raise", "leg-curl", "fly", "curl", "triceps", "calf", "core-front"] },
];
const UPPER: Split[] = [
  { name: "Upper body", movements: ["press-flat", "row", "press-overhead", "pulldown", "lateral-raise", "curl", "triceps", "fly", "rear-shoulder"] },
  { name: "Upper body", movements: ["pulldown", "press-incline", "row", "lateral-raise", "triceps", "curl", "fly", "rear-shoulder", "press-overhead", "pullover"] },
];
const LOWER: Split[] = [
  { name: "Lower body", movements: ["squat", "hinge", "leg-curl", "calf", "lunge", "core-front", "leg-extension", "hip-side", "calf"] },
  { name: "Lower body", movements: ["hinge", "squat", "hip-thrust", "leg-extension", "calf", "core-side", "leg-curl", "core-front", "calf"] },
];
const PUSH: Split[] = [
  { name: "Push", movements: ["press-flat", "press-overhead", "press-incline", "lateral-raise", "triceps", "fly", "triceps"] },
  { name: "Push", movements: ["press-incline", "press-flat", "lateral-raise", "triceps", "fly", "press-overhead", "triceps"] },
];
const PULL: Split[] = [
  { name: "Pull", movements: ["pulldown", "row", "rear-shoulder", "curl", "pullover", "curl", "core-front"] },
  { name: "Pull", movements: ["row", "pulldown", "curl", "rear-shoulder", "row", "curl", "core-side"] },
];
const LEGS: Split[] = [
  { name: "Legs", movements: ["squat", "hinge", "leg-curl", "calf", "leg-extension", "hip-thrust", "core-front", "calf"] },
  { name: "Legs", movements: ["hinge", "lunge", "leg-extension", "calf", "leg-curl", "hip-side", "core-side", "calf"] },
];

const SPLITS: Record<number, Split[]> = {
  1: [FULL[0]!],
  2: [FULL[0]!, FULL[1]!],
  3: FULL,
  4: [UPPER[0]!, LOWER[0]!, UPPER[1]!, LOWER[1]!],
  5: [UPPER[0]!, LOWER[0]!, PUSH[1]!, PULL[1]!, LEGS[1]!],
  6: [PUSH[0]!, PULL[0]!, LEGS[0]!, PUSH[1]!, PULL[1]!, LEGS[1]!],
};
export const MAX_DAYS = 6;

/** Strength grows more when the same lifts are done at least twice a week. */
const STRENGTH_SPLITS: Record<number, Split[]> = {
  ...SPLITS,
  3: [
    FULL[0]!,
    FULL[1]!,
    { name: "Full body", movements: ["squat", "press-flat", "row", "hip-thrust", "pulldown", "lateral-raise", "leg-curl", "triceps", "curl", "calf", "core-front"] },
  ],
  4: [
    UPPER[0]!,
    LOWER[0]!,
    { name: "Upper body", movements: ["press-flat", "pulldown", "press-overhead", "row", "lateral-raise", "triceps", "curl", "rear-shoulder", "fly"] },
    LOWER[1]!,
  ],
  5: [UPPER[0]!, LOWER[0]!, PUSH[0]!, PULL[1]!, LOWER[1]!],
  6: [
    PUSH[0]!,
    PULL[0]!,
    LEGS[0]!,
    { name: "Push", movements: ["press-flat", "press-overhead", "lateral-raise", "triceps", "press-incline", "fly"] },
    PULL[1]!,
    { name: "Legs", movements: ["hinge", "squat", "leg-curl", "calf", "leg-extension", "core-side", "calf"] },
  ],
};

/** More of these for focus areas, on days that have them already. */
const EXTRA: Record<Muscle, Movement[]> = {
  chest: ["fly", "press-incline"],
  back: ["pullover", "row", "pulldown"],
  shoulders: ["rear-shoulder", "lateral-raise"],
  biceps: ["curl"],
  triceps: ["triceps"],
  quads: ["leg-extension", "lunge"],
  hamstrings: ["leg-curl", "hinge"],
  glutes: ["hip-thrust", "hip-side"],
  calves: ["calf"],
  core: ["core-side", "core-front"],
};

/** What trains nearly the same when there is nothing for a movement, or everything for it is used already. */
const INSTEAD: Partial<Record<Movement, Movement[]>> = {
  squat: ["lunge", "leg-extension", "hip-thrust"],
  lunge: ["squat", "hip-thrust", "leg-extension"],
  hinge: ["hip-thrust", "leg-curl"],
  "hip-thrust": ["hinge", "lunge", "hip-side"],
  "leg-extension": ["lunge", "squat"],
  "leg-curl": ["hinge"],
  "hip-side": ["hip-thrust"],
  "press-flat": ["press-incline", "fly"],
  "press-incline": ["press-flat", "fly"],
  "press-overhead": ["lateral-raise", "rear-shoulder"],
  fly: ["press-flat", "press-incline"],
  "lateral-raise": ["rear-shoulder", "press-overhead"],
  "rear-shoulder": ["lateral-raise"],
  row: ["pulldown", "pullover"],
  pulldown: ["row", "pullover"],
  pullover: ["pulldown", "row"],
  "core-front": ["core-side"],
  "core-side": ["core-front"],
};

/** Movements over several joints, with room for more weight. */
const BIG: Movement[] = ["squat", "lunge", "hinge", "hip-thrust", "press-flat", "press-incline", "press-overhead", "row", "pulldown"];
const isBig = (exercise: Exercise): boolean => BIG.includes(exercise.movement);

/** Movements that are good to alternate, because one rests while the other works. */
const OPPOSITE: Partial<Record<Movement, Movement[]>> = {
  "press-flat": ["row", "pulldown"],
  "press-incline": ["row", "pulldown"],
  "press-overhead": ["pulldown", "row"],
  row: ["press-flat", "press-incline", "press-overhead"],
  pulldown: ["press-overhead", "press-incline", "press-flat"],
  curl: ["triceps"],
  triceps: ["curl"],
  "leg-extension": ["leg-curl"],
  "leg-curl": ["leg-extension"],
  fly: ["rear-shoulder", "pullover"],
  "rear-shoulder": ["fly"],
  pullover: ["fly"],
};

const LEVEL = { new: 1, some: 2, long: 3 };
/** Below this, something that trains nearly the same may be better. */
const POOR_FIT = -40;

/** How well an exercise fits, higher is better, or `null` if it can't or shouldn't be done. */
function fit(exercise: Exercise, place: Place, { experience, goal, easyOn }: PlanAnswers, hidden: string[]): number | null {
  const tooHard = exercise.level - LEVEL[experience];
  if (tooHard > 1 || hidden.includes(exercise.id) || exercise.hardOn?.some((joint) => easyOn.includes(joint satisfies Joint))) return null;
  if (!canDo(exercise, place)) return null;
  let score = -10 * exercise.rank;
  if (tooHard === 1) score -= 15;
  if (exercise.easy && experience !== "new") score -= 15;
  if (isLight(exercise, place)) score -= 18;
  if (goal === "strength" && exercise.lift) score += 15;
  return score;
}

/** All exercises for a movement that can be done there, the best first. */
export function exercisesFor(movement: Movement, place: Place, answers: PlanAnswers, hidden: string[] = []): Exercise[] {
  return EXERCISES.filter((exercise) => exercise.movement === movement)
    .flatMap((exercise) => {
      const score = fit(exercise, place, answers, hidden);
      return score === null ? [] : [{ exercise, score }];
    })
    .sort((a, b) => b.score - a.score)
    .map(({ exercise }) => exercise);
}

type Slot = { exercise: Exercise; heavy: boolean; sets: number };
type Day = { weekday: number; place: Place; name: string; slots: Slot[] };

/** The exercises each day could have, still without sets. `isUsed` tells which of them get any. */
function chooseExercises(answers: PlanAnswers, places: Place[], hidden: string[], isUsed: (day: number, slot: number) => boolean): Day[] {
  const split = (answers.goal === "strength" ? STRENGTH_SPLITS : SPLITS)[answers.days.length] ?? [];
  const usedBefore = new Set<string>();
  const names = split.map(({ name }) => name);
  const extra = [...focusMuscles(answers)].flatMap((muscle) => EXTRA[muscle]);
  return answers.days.map(({ weekday, placeId }, index) => {
    const { name, movements } = split[index]!;
    const place = places.find(({ id }) => id === placeId)!;
    const fitOf = (exercise: Exercise) => fit(exercise, place, answers, hidden)!;
    const slots: Slot[] = [];
    for (const movement of [...movements, ...extra.filter((item) => movements.includes(item))]) {
      const wantsHeavy = answers.goal === "strength" && slots.length < HEAVY_LIFTS;
      const isFree = (exercise: Exercise) => !slots.some((slot) => isSameOrVariant(slot.exercise, exercise));
      let choice: Exercise | undefined;
      for (const option of [movement, ...(INSTEAD[movement] ?? [])]) {
        // Something a bit too hard or too easy is only for a movement that the day wouldn't have otherwise.
        const isNeeded = option === movement && !slots.some((slot) => slot.exercise.movement === movement);
        const choices = exercisesFor(option, place, answers, hidden).filter(
          (exercise) => isFree(exercise) && (isNeeded || isRightLevel(exercise, answers)),
        );
        const best = choices[0];
        if (!best) continue;
        // Something else than on the other days, if it's about as good. Heavy lifts get better with practice, so they repeat.
        const fresh = choices.find((exercise) => !usedBefore.has(exercise.id));
        const found = fresh && !wantsHeavy && isAboutAsGood(fresh, best, place, answers, hidden) ? fresh : best;
        if (!choice || fitOf(found) > fitOf(choice)) choice = found;
        if (fitOf(choice) > POOR_FIT) break;
      }
      if (!choice) continue;
      slots.push({ exercise: choice, heavy: wantsHeavy && canBeHeavy(choice, place), sets: 0 });
    }
    slots.forEach(({ exercise }, slot) => isUsed(index, slot) && usedBefore.add(exercise.id));
    const same = names.filter((other) => other === name).length;
    const letter = "ABC"[names.slice(0, index).filter((other) => other === name).length];
    return { weekday, place, name: same > 1 ? `${name} ${letter}` : name, slots };
  });
}

const isRightLevel = ({ level, easy }: Exercise, { experience }: PlanAnswers): boolean =>
  level <= LEVEL[experience] && !(easy && experience !== "new");

/** An easier and a harder version of an exercise don't belong in the same workout. */
const isSameOrVariant = (a: Exercise, b: Exercise): boolean => a === b || a.harder === b.id || b.harder === a.id;

/** For when there is nothing better, such as curling a towel against your own leg. */
const isMakeshift = ({ load, rank }: Exercise): boolean => load === "body" && rank === 3;

const isAboutAsGood = (one: Exercise, other: Exercise, place: Place, answers: PlanAnswers, hidden: string[]): boolean =>
  (!isMakeshift(one) || isMakeshift(other)) &&
  one.level <= Math.max(other.level, LEVEL[answers.experience]) &&
  fit(one, place, answers, hidden)! >= fit(other, place, answers, hidden)! - 12;

const canBeHeavy = (exercise: Exercise, place: Place): boolean =>
  isBig(exercise) && !exercise.perSide && !["band", "body", "object"].includes(exercise.load) && !isLight(exercise, place);

/** Repetitions, or seconds for what is held. */
function rangeFor({ exercise, heavy }: Slot, place: Place, { goal, experience }: PlanAnswers): [number, number] {
  if (heavy) return experience === "new" ? [5, 8] : [3, 6];
  if (exercise.range) return exercise.range;
  // With light weights, the effort has to come from more repetitions.
  if (isLight(exercise, place)) return [12, 30];
  if (goal === "strength") return [8, 12];
  if (!isBig(exercise)) return [10, 15];
  return goal === "gain" || goal === "recomposition" ? [6, 12] : [8, 12];
}

function restFor({ exercise, heavy }: Slot, { goal }: PlanAnswers): number {
  if (heavy) return HEAVY_REST;
  if (!isBig(exercise)) return 90;
  return goal === "lose" || goal === "fit" ? 90 : 120;
}

/** In the order they are done, with pairs next to each other. */
function arrange(day: Day, answers: PlanAnswers): PlannedExercise[] {
  const focus = focusMuscles(answers);
  const order = ({ exercise, heavy }: Slot) => {
    if (heavy) return 0;
    if (exercise.muscles.includes("core")) return 4;
    if (exercise.muscles.some((muscle) => focus.has(muscle))) return isBig(exercise) ? 1 : 2;
    return isBig(exercise) ? 2 : 3;
  };
  const left = day.slots.filter(({ sets }) => sets > 0).sort((a, b) => order(a) - order(b));
  const result: PlannedExercise[] = [];
  const add = (slot: Slot, paired: boolean) =>
    result.push({
      exerciseId: slot.exercise.id,
      sets: slot.sets,
      range: rangeFor(slot, day.place, answers),
      restSeconds: paired ? PAIRED_REST : restFor(slot, answers),
    });
  while (left.length > 0) {
    const slot = left.shift()!;
    const partner = answers.pairs ? findPartner(slot, left) : undefined;
    add(slot, partner !== undefined);
    if (!partner) continue;
    result.at(-1)!.paired = true;
    left.splice(left.indexOf(partner), 1);
    add(partner, true);
  }
  return result;
}

function findPartner(slot: Slot, others: Slot[]): Slot | undefined {
  if (slot.heavy) return undefined;
  const possible = others.filter((other) => !other.heavy && !overlap(slot.exercise, other.exercise));
  return (
    possible.find(({ exercise }) => OPPOSITE[slot.exercise.movement]?.includes(exercise.movement)) ??
    // Two big movements that aren't opposites are too tiring together.
    possible.find(({ exercise }) => !isBig(exercise) || !isBig(slot.exercise))
  );
}

const overlap = (a: Exercise, b: Exercise): boolean =>
  a.muscles.some((muscle) => b.muscles.includes(muscle) || b.helpers.includes(muscle)) ||
  b.muscles.some((muscle) => a.helpers.includes(muscle));

const workSeconds = ({ exerciseId, range: [min, max] }: PlannedExercise): number => {
  const exercise = findExercise(exerciseId);
  const middle = (min + max) / 2;
  return (exercise?.held ? middle : middle * REP_SECONDS) * (exercise?.perSide ? 2 : 1);
};

/** An estimate, with warming up, resting and changing between exercises. */
export function estimateMinutes(exercises: PlannedExercise[]): number {
  let seconds = exercises.length > 0 ? WARM_UP_SECONDS : 0;
  for (let index = 0; index < exercises.length; index++) {
    const first = exercises[index]!;
    const second = first.paired ? exercises[index + 1] : undefined;
    const work = first.sets * workSeconds(first);
    if (first.restSeconds === HEAVY_REST) seconds += HEAVY_WARM_UP_SECONDS;
    if (!second) {
      seconds += CHANGE_SECONDS + work + (first.sets - 1) * first.restSeconds;
      continue;
    }
    seconds += 1.5 * CHANGE_SECONDS + work + second.sets * workSeconds(second) + (first.sets + second.sets - 1) * PAIRED_REST;
    index++;
  }
  return Math.ceil(seconds / 60);
}

export type MuscleSets = Record<Muscle, number>;

export const noSets = (): MuscleSets => Object.fromEntries(ALL_MUSCLES.map((muscle) => [muscle, 0])) as MuscleSets;

/** A set counts as half for muscles that only help. */
export function addSets(total: MuscleSets, exercise: Exercise | undefined, sets: number): MuscleSets {
  for (const muscle of exercise?.muscles ?? []) total[muscle] += sets;
  for (const muscle of exercise?.helpers ?? []) total[muscle] += sets / 2;
  return total;
}

export function countSets(exercises: { exerciseId: string; sets: number }[]): MuscleSets {
  const total = noSets();
  for (const { exerciseId, sets } of exercises) addSets(total, findExercise(exerciseId), sets);
  return total;
}

const focusMuscles = ({ focus }: PlanAnswers): Set<Muscle> =>
  new Set(focus.flatMap((area) => FOCUS_AREAS[area as FocusArea]?.muscles ?? []));

export function weeklyTargets(answers: PlanAnswers): MuscleSets {
  const sets = WEEKLY_SETS[answers.goal] + (answers.experience === "long" ? EXTRA_SETS_WHEN_TRAINED : 0);
  const focus = focusMuscles(answers);
  const targets = noSets();
  for (const muscle of ALL_MUSCLES) targets[muscle] = focus.has(muscle) ? sets * FOCUS_FACTOR : sets;
  return targets;
}

/**
 * Gives the next set to whatever helps the muscles that are furthest from their weekly target,
 * until all targets are reached or the time is used.
 */
function giveSets(days: Day[], answers: PlanAnswers): void {
  const targets = weeklyTargets(answers);
  const focus = focusMuscles(answers);
  const week = noSets();
  const perDay = new Map(days.map((day) => [day, noSets()]));
  const minutes = new Map(days.map((day) => [day, 0]));

  const tryAdd = (day: Day, slot: Slot, sets: number): boolean => {
    const total = perDay.get(day)!;
    const isTooMuch = slot.exercise.muscles.some((muscle) => total[muscle] + sets > MAX_SETS_PER_WORKOUT);
    slot.sets += sets;
    const time = estimateMinutes(arrange(day, answers));
    if (isTooMuch || time > answers.minutes) {
      slot.sets -= sets;
      return false;
    }
    minutes.set(day, time);
    addSets(total, slot.exercise, sets);
    addSets(week, slot.exercise, sets);
    return true;
  };

  const priority = (muscle: Muscle) => (focus.has(muscle) ? FOCUS_PRIORITY : LESS_URGENT.includes(muscle) ? LESS_URGENT_PRIORITY : 1);
  const need = (muscle: Muscle) => priority(muscle) * Math.max(0, 1 - week[muscle] / targets[muscle]);
  const value = ({ exercise, heavy, sets }: Slot, added: number): number => {
    // Not for muscles that only help, or a full biceps would bring in more rows.
    const direct = exercise.muscles.reduce((sum, muscle) => sum + need(muscle), 0);
    if (direct === 0) return 0;
    const gain = direct + exercise.helpers.reduce((sum, muscle) => sum + need(muscle) / 2, 0);
    return sets + added > 3 && !heavy ? gain * FOURTH_SET_VALUE : gain;
  };

  for (let index = 0; index < BASE_MOVEMENTS; index++) {
    for (const day of days) {
      const slot = day.slots[index];
      if (slot) tryAdd(day, slot, slot.heavy ? HEAVY_SETS : FIRST_SETS) || tryAdd(day, slot, 1);
    }
  }

  // Time only gets shorter, so what doesn't fit once never will.
  const full = new Set<Slot>();
  for (;;) {
    let best: { day: Day; slot: Slot; added: number; value: number } | null = null;
    for (const day of days) {
      for (const slot of day.slots) {
        const added = slot.sets === 0 ? FIRST_SETS : 1;
        if (full.has(slot) || slot.sets + added > MAX_SETS) continue;
        const setSeconds = workSeconds({ exerciseId: slot.exercise.id, sets: 1, range: rangeFor(slot, day.place, answers), restSeconds: 0 });
        const seconds = added * (setSeconds + (answers.pairs ? PAIRED_REST : restFor(slot, answers))) + (slot.sets === 0 ? CHANGE_SECONDS : 0);
        const evenness = 1 - FULL_DAY_PENALTY * (minutes.get(day)! / answers.minutes);
        const perSecond = (evenness * value(slot, added) * added) / seconds;
        if (perSecond > 0 && (!best || perSecond > best.value)) best = { day, slot, added, value: perSecond };
      }
    }
    if (!best) return;
    if (!tryAdd(best.day, best.slot, best.added)) full.add(best.slot);
  }
}

/** The same answers always give the same workouts. */
export function planWorkouts(answers: PlanAnswers, places: Place[], hidden: string[] = []): PlannedWorkout[] {
  // The first round only shows which exercises get sets, so that the others don't count as used on the other days.
  const draft = chooseExercises(answers, places, hidden, () => true);
  giveSets(draft, answers);
  const days = chooseExercises(answers, places, hidden, (day, slot) => (draft[day]?.slots[slot]?.sets ?? 0) > 0);
  giveSets(days, answers);
  return days.map((day) => ({
    weekday: day.weekday,
    placeId: day.place.id,
    name: day.name,
    exercises: arrange(day, answers),
  }));
}

/** Other exercises for the same muscles at that place: first those with the same movement, each group with the best first. */
export function alternatives(exercise: Exercise, place: Place, answers: PlanAnswers, hidden: string[] = []): { same: Exercise[]; similar: Exercise[] } {
  const others = (movement: Movement) => exercisesFor(movement, place, answers, hidden).filter((other) => other !== exercise);
  const movements = [...new Set(EXERCISES.map(({ movement }) => movement))];
  return {
    same: others(exercise.movement),
    similar: movements
      .filter((movement) => movement !== exercise.movement)
      .flatMap(others)
      .filter(({ muscles }) => muscles.some((muscle) => exercise.muscles.includes(muscle))),
  };
}

/** Puts another exercise in the place of one in the plan, with the same number of sets. */
export function replaceExercise(planned: PlannedExercise, exercise: Exercise, place: Place, answers: PlanAnswers): PlannedExercise {
  const slot: Slot = { exercise, heavy: planned.restSeconds === HEAVY_REST && canBeHeavy(exercise, place), sets: planned.sets };
  const restSeconds = planned.restSeconds === PAIRED_REST ? PAIRED_REST : restFor(slot, answers);
  return { ...planned, exerciseId: exercise.id, range: rangeFor(slot, place, answers), restSeconds };
}

/** An exercise that the user adds by hand. */
export const addedExercise = (exercise: Exercise, place: Place, answers: PlanAnswers): PlannedExercise =>
  replaceExercise({ exerciseId: exercise.id, sets: 3, range: [8, 12], restSeconds: 90 }, exercise, place, answers);

/** A muscle that gets less than the minimum. */
export type Gap = { muscle: Muscle; sets: number; reason: "time" | "equipment" };

export function findGaps(workouts: PlannedWorkout[], answers: PlanAnswers, places: Place[], hidden: string[] = []): Gap[] {
  if (workouts.length === 0) return [];
  const sets = countSets(workouts.flatMap(({ exercises }) => exercises));
  const used = places.filter(({ id }) => answers.days.some(({ placeId }) => placeId === id));
  return ALL_MUSCLES.filter((muscle) => sets[muscle] < MIN_WEEKLY_SETS).map((muscle) => {
    const possible = EXERCISES.some(
      (exercise) => exercise.muscles.includes(muscle) && used.some((place) => fit(exercise, place, answers, hidden) !== null),
    );
    return { muscle, sets: sets[muscle], reason: possible ? "time" : "equipment" };
  });
}

/** Sets to do on that day. Beginners start with fewer. */
export function setsOn({ sets }: PlannedExercise, { answers, startDay }: WorkoutPlan, day: string): number {
  const isEasyStart = answers.experience === "new" && daysBetween(startDay, day) < EASY_START_DAYS;
  return isEasyStart ? Math.min(sets, EASY_START_SETS) : sets;
}
