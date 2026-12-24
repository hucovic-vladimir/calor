/** Per 100 g or 100 ml. `null` means unknown, never zero. */
export type Nutrients = {
  kcal: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
};

/** `off:<barcode>`, `base:<staple id>` or `user:<id>`. */
export type FoodRef = string;

/** Any food that can be searched and logged, wherever it came from. */
export type Food = {
  ref: FoodRef;
  name: string;
  brand: string | null;
  per100: Nutrients;
};

/** Entered by hand or fetched by barcode. */
export type UserFood = {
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
  /** Grams or millilitres. */
  amount: number;
  per100: Nutrients;
};
