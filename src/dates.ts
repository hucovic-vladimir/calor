import { useEffect, useState } from "react";

/** The phone's local calendar day, YYYY-MM-DD. Never use toISOString() for this: it gives the UTC day. */
export function localDay(date: Date = new Date()): string {
  const pad = (value: number, length: number) => String(value).padStart(length, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** The phone's local time, HH:MM. */
export function localTime(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function isTime(text: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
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

/** For example "Dec". */
export function formatMonth(day: string): string {
  return middayOf(day).toLocaleDateString("en-GB", { month: "short" });
}

/** For example "Thu". */
export function formatWeekday(day: string): string {
  return middayOf(day).toLocaleDateString("en-GB", { weekday: "short" });
}

/** 1 is Monday, 7 is Sunday. */
export function weekdayOf(day: string): number {
  return middayOf(day).getDay() || 7;
}

export function isMonday(day: string): boolean {
  return weekdayOf(day) === 1;
}

export function relativeDay(day: string, today: string): string | null {
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  if (day === addDays(today, 1)) return "Tomorrow";
  return null;
}

/** Today's date, kept current while the app stays open past midnight. */
export const useToday = (): string => useClock(localDay);

/** The time, HH:MM, kept current while the app stays open. */
export const useTime = (): string => useClock(localTime);

/** `read` has to stay the same function. */
function useClock(read: () => string): string {
  const [value, setValue] = useState(read);
  useEffect(() => {
    const update = () => setValue(read());
    const timer = setInterval(update, 15_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [read]);
  return value;
}
