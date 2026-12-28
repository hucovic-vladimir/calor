import { useEffect, useRef, useState, type MouseEvent } from "react";
import { formatShortDay, formatWeekday, isMonday } from "../dates.ts";

/** The same for all charts, so that days line up between them. */
export const PLOT = { top: 12, height: 170, left: 42, bottom: 24 };
export const BASELINE = PLOT.top + PLOT.height;
export const CHART_HEIGHT = BASELINE + PLOT.bottom;

/** One column per day. */
export function dayColumns(width: number, dayCount: number) {
  const slot = Math.max(0, width - PLOT.left) / dayCount;
  return {
    slot,
    center: (index: number) => PLOT.left + slot * (index + 0.5),
    /** Which day a pointer is on. */
    indexAt(event: MouseEvent): number {
      const x = event.clientX - event.currentTarget.getBoundingClientRect().left - PLOT.left;
      return Math.max(0, Math.min(dayCount - 1, Math.floor(x / slot)));
    },
  };
}

/** Every day for a week, Mondays for a month, and month starts for longer. */
function axisLabel(day: string, dayCount: number): string | null {
  if (dayCount <= 7) return formatWeekday(day);
  if (dayCount <= 31) return isMonday(day) ? formatShortDay(day) : null;
  return day.endsWith("-01") ? formatShortDay(day) : null;
}

/** The labels below a chart, with where they go. */
export function dayLabels(days: string[], width: number): { day: string; x: number; label: string }[] {
  const { center } = dayColumns(width, days.length);
  return days.flatMap((day, index) => {
    const label = axisLabel(day, days.length);
    // Leave out a label that would run past the edge.
    return label && center(index) + 20 <= width + 6 ? [{ day, x: center(index), label }] : [];
  });
}

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}
