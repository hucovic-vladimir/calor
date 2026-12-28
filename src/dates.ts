import { useEffect, useState } from "react";

/** The phone's local calendar day, YYYY-MM-DD. Never use toISOString() for this: it gives the UTC day. */
export function localDay(date: Date = new Date()): string {
  const pad = (value: number, length: number) => String(value).padStart(length, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** Midday, so that daylight saving changes can't shift the day. */
function middayOf(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(year, month - 1, date, 12);
}

export function addDays(day: string, count: number): string {
  const date = middayOf(day);
  date.setDate(date.getDate() + count);
  return localDay(date);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((middayOf(to).getTime() - middayOf(from).getTime()) / 86_400_000);
}

export function isDay(text: string | null): text is string {
  return text !== null && /^\d{4}-\d{2}-\d{2}$/.test(text) && localDay(middayOf(text)) === text;
}

/** For example "Thu 24 December". */
export function formatDay(day: string): string {
  const date = middayOf(day);
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
  const rest = date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return `${weekday} ${rest}`;
}

/** For example "24 December 2026". */
export function formatFullDate(day: string): string {
  return middayOf(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** For example "24 Dec". */
export function formatShortDay(day: string): string {
  return middayOf(day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** For example "Thu". */
export function formatWeekday(day: string): string {
  return middayOf(day).toLocaleDateString("en-GB", { weekday: "short" });
}

export function isMonday(day: string): boolean {
  return middayOf(day).getDay() === 1;
}

export function relativeDay(day: string, today: string): string | null {
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  if (day === addDays(today, 1)) return "Tomorrow";
  return null;
}

/** Today's date, kept current while the app stays open past midnight. */
export function useToday(): string {
  const [today, setToday] = useState(() => localDay());
  useEffect(() => {
    const update = () => setToday(localDay());
    const timer = setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return today;
}
