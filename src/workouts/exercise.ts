import type { EquipmentId } from "./equipment.ts";

/** Muscles whose weekly sets are counted. */
export const MUSCLES = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  quads: "Front thighs",
  hamstrings: "Back thighs",
  glutes: "Glutes",
  calves: "Calves",
  core: "Core",
} as const;
export type Muscle = keyof typeof MUSCLES;
export const ALL_MUSCLES = Object.keys(MUSCLES) as Muscle[];

export const JOINTS = { knees: "Knees", lowerBack: "Lower back", shoulders: "Shoulders", wrists: "Wrists" } as const;
export type Joint = keyof typeof JOINTS;

/** What the body does. Exercises with the same movement can stand in for each other. */
export type Movement =
  | "squat"
  | "lunge"
  | "hinge"
  | "hip-thrust"
  | "leg-extension"
  | "leg-curl"
  | "calf"
  | "hip-side"
  | "press-flat"
  | "press-incline"
  | "press-overhead"
  | "fly"
  | "lateral-raise"
  | "row"
  | "pulldown"
  | "pullover"
  | "rear-shoulder"
  | "curl"
  | "triceps"
  | "core-front"
  | "core-side";

/**
 * What is lifted, which decides the weights that are possible:
 * - "pair" and "kettlebell-pair": one in each hand, and the weight is for each
 * - "body": only the user's own weight
 * - "body-plus": the same, but weight can be added with a belt or vest
 * - "object": something with its own weight, such as a sandbag
 * - "band": no known weight
 */
export type Load =
  | "pair"
  | "single"
  | "kettlebell"
  | "kettlebell-pair"
  | "barbell"
  | "ez-bar"
  | "trap-bar"
  | "plate"
  | "machine"
  | "cable"
  | "object"
  | "band"
  | "body"
  | "body-plus";

export type Exercise = {
  /** Stored with every workout, so it never changes and is never used again for something else. */
  id: string;
  name: string;
  movement: Movement;
  /** Trained directly. A set counts as 1 for them. */
  muscles: Muscle[];
  /** Trained along with them. A set counts as half. */
  helpers: Muscle[];
  /** One of these sets is enough. An empty one means no equipment. */
  needs: EquipmentId[][];
  load: Load;
  /** 1 is fine for beginners, 2 takes some practice, 3 takes a lot of strength or skill. */
  level: 1 | 2 | 3;
  /** Too easy for anyone who isn't new, unless there's nothing else. */
  easy?: true;
  /** Within its movement, 1 is the first choice. */
  rank: 1 | 2 | 3;
  /** One of the lifts people measure their strength with. */
  lift?: true;
  /** Joints it loads a lot. */
  hardOn?: Joint[];
  /** With less than this, most people couldn't make it hard enough. In kg, like the weight that's logged. */
  usefulKg?: number;
  /** Instead of the range of the goal. Repetitions, or seconds if it's held. */
  range?: [min: number, max: number];
  held?: true;
  /** One side at a time. */
  perSide?: true;
  /** What to do once this is too easy and there's no heavier weight. */
  harder?: string;
  steps: string[];
};
