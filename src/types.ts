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
