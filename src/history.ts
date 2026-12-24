import { addDays } from "./dates.ts";
import { MACROS, sumNutrients, type Totals } from "./nutrition.ts";
import type { LogEntry } from "./types.ts";

export type HistoryDay = {
  day: string;
  /** null when nothing was logged. That's different from a day of 0 kcal. */
  totals: Totals | null;
};

/** One item per calendar day, oldest first, ending with `lastDay`. */
export function summarizeDays(entries: LogEntry[], lastDay: string, dayCount: number): HistoryDay[] {
  const byDay = new Map<string, LogEntry[]>();
  for (const entry of entries) {
    const sameDay = byDay.get(entry.date);
    if (sameDay) sameDay.push(entry);
    else byDay.set(entry.date, [entry]);
  }
  return Array.from({ length: dayCount }, (_, index) => {
    const day = addDays(lastDay, index - dayCount + 1);
    const logged = byDay.get(day);
    return { day, totals: logged ? sumNutrients(logged) : null };
  });
}

/** Daily average over the days that have entries. null when there are none. */
export function averageDay(days: HistoryDay[]): { totals: Totals; dayCount: number } | null {
  const logged = days.flatMap((item) => item.totals ?? []);
  if (logged.length === 0) return null;
  const average = (key: keyof Totals) => {
    const sum = { value: 0, known: 0, missing: 0 };
    for (const totals of logged) {
      sum.value += totals[key].value / logged.length;
      sum.known += totals[key].known;
      sum.missing += totals[key].missing;
    }
    return sum;
  };
  const [protein, carbs, fat] = MACROS.map(average) as [Totals["protein"], Totals["carbs"], Totals["fat"]];
  return { dayCount: logged.length, totals: { kcal: average("kcal"), protein, carbs, fat } };
}

/** Round axis values from 0 up to `max`, at most five of them. */
export function axisTicks(max: number): number[] {
  const step = [50, 100, 200, 500, 1000, 2000, 5000, 10_000].find((size) => max / size <= 4) ?? Math.ceil(max / 4);
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, index) => index * step);
}
