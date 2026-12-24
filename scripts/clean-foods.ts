import type { FoodRow } from "../src/foods/food-file.ts";

/** A product as exported by DuckDB. Every value is still the raw text. */
export type RawProduct = {
  code: string | null;
  name: string | null;
  brand: string | null;
  kcal: string | null;
  /** kJ as entered from the label. */
  kj: string | null;
  /** Energy in kJ, which Open Food Facts derives from kcal when only kcal was entered. */
  energy: string | null;
  protein: string | null;
  carbs: string | null;
  fat: string | null;
  modified: string | null;
};

export type DropReason =
  | "no barcode"
  | "no name"
  | "no calorie value"
  | "negative value"
  | "over 900 kcal"
  | "macro over 100 g"
  | "duplicate barcode";

export type CleanResult = {
  rows: FoodRow[];
  dropped: Record<DropReason, number>;
  kcalFromKj: number;
  kjEnteredAsKcal: { name: string; before: number; after: number }[];
};

const KJ_PER_KCAL = 4.184;

const ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
};

export function cleanText(text: string | null): string {
  return (text ?? "")
    .replace(/&(?:#(\d+)|([a-z]+));/gi, (match, code: string | undefined, name: string | undefined) => {
      if (code) return String.fromCodePoint(Number(code));
      return ENTITIES[(name ?? "").toLowerCase()] ?? match;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/** Missing or unreadable numbers become `null`, never 0. */
export function parseNumber(text: string | null): number | null {
  if (text === null || text.trim() === "") return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/**
 * True when the calorie field clearly holds kilojoules: it is about 4.2 times
 * what the macros add up to, and the kJ entered from the label doesn't support it.
 * The kJ check protects foods such as inulin, whose fibre makes the macros
 * look too low even though the calories are right.
 */
export function isKjEnteredAsKcal(
  kcal: number,
  kj: number | null,
  protein: number | null,
  carbs: number | null,
  fat: number | null,
): boolean {
  if (protein === null || carbs === null || fat === null) return false;
  const fromMacros = 4 * protein + 4 * carbs + 9 * fat;
  if (fromMacros <= 20) return false;
  const ratio = kcal / fromMacros;
  if (ratio < 3.8 || ratio > 4.6) return false;
  const kjSupportsKcal = kj !== null && Math.abs(kj / KJ_PER_KCAL - kcal) <= 0.1 * kcal;
  return !kjSupportsKcal;
}

const round1 = (value: number): number => Math.round(value * 10) / 10;
const round1OrNull = (value: number | null): number | null => (value === null ? null : round1(value));

export function cleanProducts(products: RawProduct[]): CleanResult {
  const dropped: Record<DropReason, number> = {
    "no barcode": 0,
    "no name": 0,
    "no calorie value": 0,
    "negative value": 0,
    "over 900 kcal": 0,
    "macro over 100 g": 0,
    "duplicate barcode": 0,
  };
  const kjEnteredAsKcal: CleanResult["kjEnteredAsKcal"] = [];
  let kcalFromKj = 0;
  const byCode = new Map<string, { row: FoodRow; modified: number }>();

  for (const product of products) {
    const code = (product.code ?? "").trim();
    if (!code) {
      dropped["no barcode"]++;
      continue;
    }
    const name = cleanText(product.name);
    if (!name) {
      dropped["no name"]++;
      continue;
    }

    const kj = parseNumber(product.kj);
    const protein = parseNumber(product.protein);
    const carbs = parseNumber(product.carbs);
    const fat = parseNumber(product.fat);
    let kcal = parseNumber(product.kcal);
    let convertedFromKj = false;
    if (kcal === null) {
      const energy = kj ?? parseNumber(product.energy);
      if (energy === null) {
        dropped["no calorie value"]++;
        continue;
      }
      kcal = energy / KJ_PER_KCAL;
      convertedFromKj = true;
    }

    const macros = [protein, carbs, fat].filter((value) => value !== null);
    if (kcal < 0 || macros.some((value) => value < 0)) {
      dropped["negative value"]++;
      continue;
    }
    if (macros.some((value) => value > 100)) {
      dropped["macro over 100 g"]++;
      continue;
    }
    const correctedKcal = isKjEnteredAsKcal(kcal, kj, protein, carbs, fat) ? kcal / KJ_PER_KCAL : null;
    const finalKcal = correctedKcal ?? kcal;
    if (finalKcal > 900) {
      dropped["over 900 kcal"]++;
      continue;
    }

    const modified = parseNumber(product.modified) ?? 0;
    const existing = byCode.get(code);
    if (existing) {
      dropped["duplicate barcode"]++;
      if (existing.modified >= modified) continue;
    }

    if (convertedFromKj) kcalFromKj++;
    if (correctedKcal !== null) {
      kjEnteredAsKcal.push({ name, before: round1(kcal), after: round1(correctedKcal) });
    }
    byCode.set(code, {
      modified,
      row: [
        code,
        name,
        cleanText(product.brand).replace(/\s*,\s*/g, ", ") || null,
        round1(finalKcal),
        round1OrNull(protein),
        round1OrNull(carbs),
        round1OrNull(fat),
      ],
    });
  }

  const rows = [...byCode.values()].map((entry) => entry.row).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return { rows, dropped, kcalFromKj, kjEnteredAsKcal };
}
