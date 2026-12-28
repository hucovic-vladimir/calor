import type { Total } from "./nutrition.ts";

/** Reads a number of zero or more, typed with a decimal comma or point. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (!/^(\d+([.,]\d*)?|[.,]\d+)$/.test(trimmed)) return null;
  return Number(trimmed.replace(",", "."));
}

/** Reads an amount above zero. */
export function parseAmount(text: string): number | null {
  const value = parseDecimal(text);
  return value === 0 ? null : value;
}

export function formatKcal(value: number): string {
  return Math.round(value).toLocaleString("en-GB");
}

/** For estimates, for example "about 2,650 kcal". */
export const formatAboutKcal = (value: number): string => `about ${formatKcal(Math.round(value / 50) * 50)} kcal`;

/** One decimal place below 10 g, whole grams above. */
export function formatGrams(value: number | null): string {
  return value === null ? "unknown" : `${trimGrams(value, Math.round)} g`;
}

/** Marks a total as incomplete when some foods have no value for it. */
export function formatTotalGrams(total: Total): string {
  if (total.missing === 0) return formatGrams(total.value);
  if (total.known === 0) return "unknown";
  // Rounded down, so that "at least" stays true.
  return `≥ ${trimGrams(total.value, (value) => Math.floor(value + 1e-9))} g`;
}

function trimGrams(value: number, round: (value: number) => number): string {
  const oneDecimal = round(value * 10) / 10;
  return (oneDecimal < 10 ? oneDecimal : round(value)).toLocaleString("en-GB");
}
