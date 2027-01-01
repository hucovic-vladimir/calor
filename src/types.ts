/** Per 100 g or 100 ml. `null` means unknown, never zero. */
export type Nutrients = {
  kcal: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

export type Unit = "g" | "ml";

/** A common amount of a food, in the food's unit. The name is for foods with several sizes, such as "Malé". */
export type Portion = { kind: "package" | "piece" | "serving"; name?: string; amount: number };

/** What the amounts and nutrients of a food refer to. Both are missing if unknown. */
export type Measure = { unit?: Unit; portions?: Portion[] };

/** `off:<barcode>`, `user:<id>`, or `<source>:<id>` for the sources in `data/sources/`, such as `base:banan`. */
export type FoodRef = string;

/** Any food that can be searched and logged, wherever it came from. */
export type Food = Measure & {
  ref: FoodRef;
  name: string;
  brand: string | null;
  per100: Nutrients;
  /** File name of its photo, without the ending. */
  photo?: string | undefined;
  /** Other names it can be found by. */
  aliases?: string[];
  /** Not marked as sold in Czechia, so equally good matches come first. */
  foreign?: boolean;
  /** A plain food such as an egg, not a product, so it comes before products. Less common ones come after the others. */
  basic?: boolean | "less common";
  /** Where the values are from, if not from the list the food is in. */
  origin?: string;
};

/** Entered by hand or fetched by barcode. */
export type UserFood = Measure & {
  id: string;
  code: string | null;
  name: string;
  brand: string | null;
  per100: Nutrients;
  source: "manual" | "off";
  updatedAt: string;
};

/** Daily targets. `null` means no goal is set. */
export type Goals = Nullable<Nutrients>;
type Nullable<T> = { [Key in keyof T]: T[Key] | null };

/** What the goals were calculated from. */
export type GoalPlan = {
  kind: "lose" | "gain" | "recomposition" | "maintain";
  sex: "female" | "male";
  age: number;
  heightCm: number;
  /** On the start day. */
  weightKg: number;
  /** Total energy divided by resting energy. */
  activity: number;
  strengthTraining: boolean;
  /** Local calendar day, YYYY-MM-DD. */
  startDay: string;
  /** Since when the user eats and moves this way, if that's earlier than the start day. */
  since?: string;
  /** The activity level the user chose, if `activity` was measured instead. */
  chosenActivity?: number;
  /** Only when losing or gaining weight. */
  target: { weightKg: number; day: string } | null;
};

/** One per day. */
export type WeighIn = {
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  weightKg: number;
  /** ISO timestamp. Lets an import keep the newer copy. */
  updatedAt: string;
};

/** When a habit is on the list. */
export type HabitSchedule = {
  /** The first local calendar day it applies to, YYYY-MM-DD. */
  from: string;
  /** Local time it should be done by, HH:MM. `null` means any time that day. */
  time: string | null;
  /** 1 is Monday, 7 is Sunday. Sorted, and never empty. */
  weekdays: number[];
};

/** Only used for habits with a time. */
export type HabitReminders = {
  /** `null` means no reminder ahead of the time. */
  beforeMinutes: number | null;
  atTime: boolean;
  /** How often to remind again until the habit is done. `null` means never. */
  repeatMinutes: number | null;
  /** `null` means until the day ends. */
  maxRepeats: number | null;
};

export type Habit = {
  id: string;
  name: string;
  /** Follows the training days of the workout plan, and is checked off by finishing the workouts of the day. */
  follows?: "workouts";
  /** Oldest first, and never empty. A change adds an item, so past days keep the rules they had. */
  schedule: HabitSchedule[];
  reminders: HabitReminders;
  /** ISO timestamp. */
  createdAt: string;
  /** ISO timestamp. Lets an import keep the newer copy. */
  updatedAt: string;
};

/** A habit that was done on a day. One per habit and day. */
export type HabitCheck = {
  habitId: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  /** Local time it was checked off, HH:MM. `null` if that happened on a later day. */
  time: string | null;
  /** ISO timestamp. Lets an import keep the newer copy. */
  updatedAt: string;
};

export type LogEntry = {
  id: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  /** ISO timestamp. */
  createdAt: string;
  /** ISO timestamp. Lets an import keep the newer copy. */
  updatedAt: string;
  foodRef: FoodRef;
  /** Name, brand and nutrients are copied, so food list updates never change past days. */
  name: string;
  brand: string | null;
  amount: number;
  /** Missing if it wasn't known. Shown as g then. */
  unit?: Unit;
  per100: Nutrients;
};

/** Where the user trains. Equipment and exercises are ids from `src/workouts/`. */
export type Place = {
  id: string;
  name: string;
  equipment: string[];
  /** In kg, sorted. Only used with the equipment of that name. */
  dumbbells: number[];
  /** Two of each, for exercises with one in each hand. */
  dumbbellPairs: boolean;
  kettlebells: number[];
  kettlebellPairs: boolean;
  /** Weight of the empty bar in kg, by equipment id. */
  bars: Record<string, number>;
  /** `count` is how many there are in all. */
  plates: { kg: number; count: number }[];
  /** ISO timestamp. */
  createdAt: string;
  /** ISO timestamp. Lets an import keep the newer copy. */
  updatedAt: string;
};

/** How hard cardio is, from very easy to all out. */
export type Zone = 1 | 2 | 3 | 4 | 5;

/** Hard parts with easy parts in between. */
export type Intervals = { count: number; workMinutes: number; restMinutes: number };

/** One kind of cardio. */
export type CardioKind = {
  /** An id from `src/workouts/cardio.ts`. */
  activity: string;
  zone: Zone;
  /** In all, with the easy parts of intervals. */
  minutes: number;
  intervals: Intervals | null;
  /** 1 is Monday, 7 is Sunday. Sorted, and never empty. No day has two kinds. */
  weekdays: number[];
};

/** What the user wants from the workout plan. */
export type PlanAnswers = {
  goal: "lose" | "gain" | "recomposition" | "strength" | "fit";
  experience: "new" | "some" | "long";
  /** Strength training, sorted by weekday. Can be empty if there is cardio. */
  days: { weekday: number; placeId: string }[];
  /** For one workout, without cardio. */
  minutes: number;
  /** Areas to train most, from `FOCUS_AREAS`. */
  focus: string[];
  /** Joints to go easy on, from `JOINTS`. */
  easyOn: string[];
  /** Alternate two exercises to save time. */
  pairs: boolean;
  cardio: CardioKind[];
  /** For estimating the highest heart rate. Missing if not given. */
  age?: number;
  /** The user's own highest heart rate, if they know it. */
  maxHeartRate?: number;
};

export type PlannedExercise = {
  exerciseId: string;
  sets: number;
  /** Repetitions, or seconds if the exercise is held. For each side if it's done one side at a time. */
  range: [min: number, max: number];
  restSeconds: number;
  /** Alternates with the next exercise in the list. */
  paired?: boolean;
};

export type PlannedWorkout = { weekday: number; placeId: string; name: string; exercises: PlannedExercise[] };

export type WorkoutPlan = {
  answers: PlanAnswers;
  workouts: PlannedWorkout[];
  /** Exercises the user never wants to see. */
  hidden: string[];
  /** Local calendar day, YYYY-MM-DD. When the first plan was made. Beginners start with fewer sets. */
  startDay: string;
  /** Since when the training days are these. Nothing was missed before that. */
  daysFrom: string;
  /** ISO timestamp. */
  updatedAt: string;
};

export type LoggedSet = {
  /** In each hand if there are two weights. `null` without a weight, or if it isn't known yet. */
  kg: number | null;
  /** Repetitions or seconds, like the range. */
  count: number | null;
  done: boolean;
};

/** Name and target are copied, so a new plan or exercise list never changes past workouts. */
export type LoggedExercise = Omit<PlannedExercise, "sets"> & { name: string; sets: LoggedSet[] };

export type LoggedCardio = Pick<CardioKind, "activity" | "zone" | "minutes" | "intervals">;

/** A workout that was started, or finished. */
export type Workout = {
  id: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  name: string;
  /** The weekday it was planned for, or `null` if it wasn't in the plan. */
  plannedFor: number | null;
  placeId: string | null;
  /** ISO timestamp. */
  startedAt: string;
  /** ISO timestamp. `null` while it's going on. */
  finishedAt: string | null;
  exercises: LoggedExercise[];
  /** Instead of exercises. */
  cardio: LoggedCardio | null;
  /** ISO timestamp. When the rest after the last set ends. */
  restUntil?: string;
  /** ISO timestamp. Lets an import keep the newer copy. */
  updatedAt: string;
};
