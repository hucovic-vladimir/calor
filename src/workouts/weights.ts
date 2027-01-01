import type { Place } from "../types.ts";
import { plateSums } from "./equipment.ts";
import type { Exercise, Load } from "./exercise.ts";

/**
 * The weights an exercise can be done with at a place:
 * - a list, when the user said what they have
 * - a usual step, for machines and cables, whose stacks the app doesn't know
 * - "any", when the weight can't be changed in known steps
 * - `null`, when no weight is used
 */
export type Weights = number[] | { step: number } | "any" | null;

const MACHINE_STEP = 5;
const CABLE_STEP = 2.5;

export function weightsFor(load: Load, place: Place): Weights {
  const { dumbbells, dumbbellPairs, kettlebells, kettlebellPairs, plates, bars, equipment } = place;
  switch (load) {
    case "pair":
      return dumbbellPairs ? dumbbells : [];
    case "single":
      return dumbbells;
    case "kettlebell":
      return kettlebells;
    case "kettlebell-pair":
      return kettlebellPairs ? kettlebells : [];
    case "barbell":
    case "ez-bar":
    case "trap-bar":
      return bars[load] === undefined ? [] : plateSums(plates, bars[load]);
    case "plate":
      return plateSums(plates, null).filter((kg) => kg > 0);
    case "body-plus":
      if (equipment.includes("dip-belt") && equipment.includes("plates")) return plateSums(plates, null).filter((kg) => kg > 0);
      return equipment.includes("weight-vest") ? "any" : null;
    case "machine":
      return { step: MACHINE_STEP };
    case "cable":
      return { step: CABLE_STEP };
    case "object":
      return "any";
    case "band":
    case "body":
      return null;
  }
}

/** Whether the equipment for it is there. */
export function canDo(exercise: Exercise, place: Place): boolean {
  if (!exercise.needs.some((set) => set.every((id) => place.equipment.includes(id)))) return false;
  const weights = weightsFor(exercise.load, place);
  return !Array.isArray(weights) || weights.length > 0 || exercise.load === "body-plus";
}

/** Whether even the heaviest weight there is light for it, so it takes many repetitions. */
export function isLight(exercise: Exercise, place: Place): boolean {
  const weights = weightsFor(exercise.load, place);
  return Array.isArray(weights) && exercise.usefulKg !== undefined && (weights.at(-1) ?? 0) < exercise.usefulKg;
}
