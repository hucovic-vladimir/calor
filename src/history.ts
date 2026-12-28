import { addDays } from "./dates.ts";
import { trendAt } from "./goals/measure.ts";
import { MACROS, nutrientsFor, sumNutrients, type Totals } from "./nutrition.ts";
import type { LogEntry, WeighIn } from "./types.ts";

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

/** Only the days with entries. */
export function sumKcalByDay(entries: LogEntry[]): Map<string, number> {
  const byDay = new Map<string, number>();
  for (const { date, per100, amount } of entries) {
    byDay.set(date, (byDay.get(date) ?? 0) + nutrientsFor(per100, amount).kcal);
  }
  return byDay;
}

export type WeightDay = { day: string; weighedKg: number | null; trendKg: number | null };

/** With fewer weigh-ins, there's no trend to see. */
const MIN_TREND_WEIGH_INS = 3;

/** One item for each day, with the trend between the first and the last weigh-in ever. `weighIns` are sorted by date. */
export function summarizeWeights(weighIns: WeighIn[], days: string[]): WeightDay[] {
  const byDay = new Map(weighIns.map(({ date, weightKg }) => [date, weightKg]));
  const [first, last] = [weighIns[0]?.date ?? "", weighIns.at(-1)?.date ?? ""];
  const hasTrend = weighIns.length >= MIN_TREND_WEIGH_INS;
  return days.map((day) => ({
    day,
    weighedKg: byDay.get(day) ?? null,
    trendKg: hasTrend && day >= first && day <= last ? trendAt(weighIns, day) : null,
  }));
}

/** Axis limits around a range that doesn't start at 0, with a few round values in it. */
export function rangeTicks(min: number, max: number): { bottom: number; top: number; ticks: number[] } {
  // At least 2 kg high, so that small ups and downs look small.
  const margin = Math.max(0.3, (2 - (max - min)) / 2);
  const [bottom, top] = [min - margin, max + margin];
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((size) => (top - bottom) / size <= 5) ?? 100;
  const ticks = [];
  for (let tick = Math.ceil(bottom / step) * step; tick <= top; tick += step) ticks.push(tick);
  return { bottom, top, ticks };
}
