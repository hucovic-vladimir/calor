import { MAX_KCAL, MAX_MACRO } from "../nutrition.ts";
import type { Nutrients } from "../types.ts";

/**
 * Rules for Open Food Facts data, shared by the food list build and the
 * barcode lookup. Values are per 100 g or 100 ml, still as the raw text.
 */
export type RawNutrients = {
  kcal: string | null;
  /** kJ as entered from the label. */
  kj: string | null;
  /** Energy in kJ, which Open Food Facts derives from kcal when only kcal was entered. */
  energy: string | null;
  protein: string | null;
  carbs: string | null;
  fat: string | null;
};

export type NutrientProblem = "no calorie value" | "negative value" | "over 900 kcal" | "macro over 100 g";

export type CleanNutrients = {
  per100: Nutrients;
  kcalFromKj: boolean;
  /** The calories as entered, if they turned out to be kilojoules. */
  kjEnteredAsKcal: number | null;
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

export const cleanBrand = (text: string | null): string | null => cleanText(text).replace(/\s*,\s*/g, ", ") || null;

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
function isKjEnteredAsKcal(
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

/** Returns the reason if the values can't be used. */
export function cleanNutrients(raw: RawNutrients): CleanNutrients | NutrientProblem {
  const kj = parseNumber(raw.kj);
  const protein = parseNumber(raw.protein);
  const carbs = parseNumber(raw.carbs);
  const fat = parseNumber(raw.fat);
  let kcal = parseNumber(raw.kcal);
  const kcalFromKj = kcal === null;
  if (kcal === null) {
    const energy = kj ?? parseNumber(raw.energy);
    if (energy === null) return "no calorie value";
    kcal = energy / KJ_PER_KCAL;
  }

  const macros = [protein, carbs, fat].filter((value) => value !== null);
  if (kcal < 0 || macros.some((value) => value < 0)) return "negative value";
  if (macros.some((value) => value > MAX_MACRO)) return "macro over 100 g";
  const isKj = isKjEnteredAsKcal(kcal, kj, protein, carbs, fat);
  const finalKcal = isKj ? kcal / KJ_PER_KCAL : kcal;
  if (finalKcal > MAX_KCAL) return "over 900 kcal";

  return {
    per100: {
      kcal: round1(finalKcal),
      protein: round1OrNull(protein),
      carbs: round1OrNull(carbs),
      fat: round1OrNull(fat),
    },
    kcalFromKj,
    kjEnteredAsKcal: isKj ? round1(kcal) : null,
  };
}
