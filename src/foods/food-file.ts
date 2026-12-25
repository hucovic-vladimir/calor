import type { Measure, Portion, Unit } from "../types.ts";

/**
 * Format of the read-only food lists shipped in `public/data/`.
 *
 * Rows are arrays rather than objects because that halves the file size.
 * Nutrients are per 100 g or 100 ml. `null` means unknown, never zero.
 */
export type FoodRow = [
  /** Barcode for `foods.json`, a fixed text id for `staples.json`. */
  id: string,
  name: string,
  brand: string | null,
  kcal: number,
  protein: number | null,
  carbs: number | null,
  fat: number | null,
  /** The rest is left out if unknown. The sizes are in this unit. */
  unit?: Unit,
  packageSize?: number | null,
  pieceSize?: number | null,
  servingSize?: number | null,
];

export type FoodFile = {
  /** Build date, YYYY-MM-DD. */
  version: string;
  count: number;
  rows: FoodRow[];
};

const KINDS = ["package", "piece", "serving"] as const satisfies Portion["kind"][];

/** The last columns of a row. */
export function measureToColumns({ unit, portions = [] }: Measure): [Unit?, (number | null)?, (number | null)?, (number | null)?] {
  if (!unit) return [];
  const [pack, piece, serving] = KINDS.map((kind) => portions.find((portion) => portion.kind === kind)?.amount ?? null);
  if (serving) return [unit, pack, piece, serving];
  if (piece) return [unit, pack, piece];
  return pack ? [unit, pack] : [unit];
}

export function rowToMeasure([, , , , , , , unit, ...sizes]: FoodRow): Measure {
  if (!unit) return {};
  const portions = KINDS.flatMap((kind, index) => {
    const amount = sizes[index];
    return amount ? [{ kind, amount }] : [];
  });
  return portions.length > 0 ? { unit, portions } : { unit };
}

/** One row per line, so a refresh gives a readable git diff. */
export function serializeFoodFile(version: string, rows: FoodRow[]): string {
  const lines = rows.map((row) => JSON.stringify(row)).join(",\n");
  return `{"version":${JSON.stringify(version)},"count":${rows.length},"rows":[\n${lines}\n]}\n`;
}
