import type { Food, Measure, Portion, Unit } from "../types.ts";

/**
 * Format of `public/data/foods.json`, the products from Open Food Facts.
 *
 * Rows are arrays rather than objects because that halves the file size.
 * Nutrients are per 100 g or 100 ml. `null` means unknown, never zero.
 */
export type FoodRow = [
  barcode: string,
  name: string,
  brand: string | null,
  kcal: number,
  protein: number | null,
  carbs: number | null,
  fat: number | null,
  /** The rest is left out if unknown. The number is part of the photo's file name. */
  photo?: number | null,
  /** The sizes are in this unit. */
  unit?: Unit,
  packageSize?: number | null,
  pieceSize?: number | null,
  servingSize?: number | null,
];

export type FoodFile = {
  /** Build date, YYYY-MM-DD. */
  version: string;
  count: number;
  /** How many of the rows are marked as sold in Czechia. They come first, and the others are shown after them in search. */
  czech: number;
  rows: FoodRow[];
};

/** A smaller source, such as a restaurant. The list of them is in `public/data/sources.json`. */
export type SourceInfo = {
  /** Its foods are in `public/data/<source>.json`. */
  source: string;
  name: string;
  url: string;
  /** When the values were read, YYYY-MM-DD. */
  retrieved: string;
  /** Its foods are plain ones such as an egg, not products. Search shows them first. */
  basic?: true;
  count: number;
};

/** Format of `public/data/<source>.json`, written by `scripts/build-sources.ts`. */
export type SourceFoods = Omit<SourceInfo, "count"> & { foods: (Omit<Food, "ref" | "photo"> & { id: string })[] };

const KINDS = ["package", "piece", "serving"] as const satisfies Portion["kind"][];

/** Photo numbers by barcode. */
export type PhotoNumbers = Record<string, number>;

export function withPhotos(rows: FoodRow[], photos: PhotoNumbers): FoodRow[] {
  return rows.map(([id, name, brand, kcal, protein, carbs, fat, , ...measure]) => {
    const photo = photos[id] ?? null;
    const row: FoodRow = [id, name, brand, kcal, protein, carbs, fat];
    if (photo !== null || measure.length > 0) row.push(photo, ...measure);
    return row;
  });
}

/** The columns after the photo. */
export function measureToColumns({ unit, portions = [] }: Measure): [Unit?, (number | null)?, (number | null)?, (number | null)?] {
  if (!unit) return [];
  const [pack, piece, serving] = KINDS.map((kind) => portions.find((portion) => portion.kind === kind)?.amount ?? null);
  if (serving) return [unit, pack, piece, serving];
  if (piece) return [unit, pack, piece];
  return pack ? [unit, pack] : [unit];
}

export function rowToMeasure([, , , , , , , , unit, ...sizes]: FoodRow): Measure {
  if (!unit) return {};
  const portions = KINDS.flatMap((kind, index) => {
    const amount = sizes[index];
    return amount ? [{ kind, amount }] : [];
  });
  return portions.length > 0 ? { unit, portions } : { unit };
}

/** One row per line, so a refresh gives a readable git diff. */
export function serializeFoodFile(version: string, rows: FoodRow[], czech: number): string {
  const lines = rows.map((row) => JSON.stringify(row)).join(",\n");
  return `{"version":${JSON.stringify(version)},"count":${rows.length},"czech":${czech},"rows":[\n${lines}\n]}\n`;
}
