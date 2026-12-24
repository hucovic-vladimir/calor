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
];

export type FoodFile = {
  /** Build date, YYYY-MM-DD. */
  version: string;
  count: number;
  rows: FoodRow[];
};

/** One row per line, so a refresh gives a readable git diff. */
export function serializeFoodFile(version: string, rows: FoodRow[]): string {
  const lines = rows.map((row) => JSON.stringify(row)).join(",\n");
  return `{"version":${JSON.stringify(version)},"count":${rows.length},"rows":[\n${lines}\n]}\n`;
}
