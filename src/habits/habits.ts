import { addDays, weekdayOf } from "../dates.ts";
import type { Habit, HabitCheck, HabitReminders, HabitSchedule } from "../types.ts";

export const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

export const DEFAULT_REMINDERS: HabitReminders = {
  beforeMinutes: 60,
  atTime: true,
  repeatMinutes: 60,
  maxRepeats: null,
};

/** "open" is a day that isn't over yet. "off" is a day the habit isn't on the list. */
export type HabitState = "done" | "late" | "missed" | "open" | "off";

export type HabitDay = { day: string; state: HabitState; check: HabitCheck | undefined };

/** Finds the check of a habit on a day. */
export type Checks = Map<string, HabitCheck>;

export const checkKey = (habitId: string, day: string): string => `${habitId} ${day}`;

export const indexChecks = (checks: HabitCheck[]): Checks =>
  new Map(checks.map((check) => [checkKey(check.habitId, check.date), check]));

export const firstDay = (habit: Habit): string => habit.schedule[0]!.from;

/** The rules for that day, or `undefined` before the habit was added. */
export const scheduleOn = (habit: Habit, day: string): HabitSchedule | undefined =>
  habit.schedule.findLast(({ from }) => from <= day);

export const currentSchedule = (habit: Habit): HabitSchedule => habit.schedule.at(-1)!;

export const isScheduled = (habit: Habit, day: string): boolean =>
  scheduleOn(habit, day)?.weekdays.includes(weekdayOf(day)) ?? false;

export function habitDay(habit: Habit, checks: Checks, day: string, today: string): HabitDay {
  const check = checks.get(checkKey(habit.id, day));
  return { day, check, state: stateOf(habit, check, day, today) };
}

function stateOf(habit: Habit, check: HabitCheck | undefined, day: string, today: string): HabitState {
  // First, because a habit can be done and then moved to other weekdays on the same day.
  if (check) {
    const due = scheduleOn(habit, day)?.time;
    return check.time && due && check.time > due ? "late" : "done";
  }
  if (!isScheduled(habit, day)) return "off";
  return day < today ? "missed" : "open";
}

/** By time, with those that can be done any time last. */
export function sortHabits(habits: Habit[], day: string): Habit[] {
  const order = (habit: Habit) => `${scheduleOn(habit, day)?.time ?? "any"} ${habit.createdAt}`;
  return habits.toSorted((a, b) => (order(a) < order(b) ? -1 : 1));
}

/** What to do on that day, or what was done. */
export const habitsOn = (habits: Habit[], checks: Checks, day: string, today: string): Habit[] =>
  sortHabits(habits, day).filter((habit) => habitDay(habit, checks, day, today).state !== "off");

/** One item per calendar day, oldest first, ending with `today`. */
export const habitDays = (habit: Habit, checks: Checks, today: string, dayCount: number): HabitDay[] =>
  Array.from({ length: dayCount }, (_, index) => habitDay(habit, checks, addDays(today, index - dayCount + 1), today));

export type HabitCounts = {
  done: number;
  /** Days that are over or done. */
  of: number;
  /** `null` if that isn't known for any day: the habit had no time, or was only checked off on later days. */
  onTime: number | null;
};

export function countDays(habit: Habit, days: HabitDay[]): HabitCounts {
  const counted = days.filter(({ state }) => state !== "off" && state !== "open");
  const done = counted.filter(({ state }) => state !== "missed");
  const timed = done.filter(({ day, check }) => check?.time && scheduleOn(habit, day)?.time);
  const onTime = timed.length > 0 ? timed.filter(({ state }) => state === "done").length : null;
  return { of: counted.length, done: done.length, onTime };
}

/** Applies new rules from `today` on. */
export function changeSchedule(schedule: HabitSchedule[], today: string, rules: Omit<HabitSchedule, "from">): HabitSchedule[] {
  const past = schedule.filter(({ from }) => from < today);
  const last = past.at(-1);
  const same = last && last.time === rules.time && last.weekdays.join() === rules.weekdays.join();
  return same ? past : [...past, { from: today, ...rules }];
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const dayName = (weekday: number): string => DAY_NAMES[weekday - 1]!;

/** For example "every day" or "Mon, Wed, Fri". */
export function describeDays(weekdays: number[]): string {
  if (weekdays.length === 7) return "every day";
  if (weekdays.join() === "1,2,3,4,5") return "Monday to Friday";
  if (weekdays.join() === "6,7") return "weekends";
  return weekdays.map(dayName).join(", ");
}

/** For example "By 08:00, every day". */
export const describeSchedule = ({ time, weekdays }: HabitSchedule): string =>
  `${time ? `By ${time}` : "Any time"}, ${describeDays(weekdays)}`;

/** `now` is the local time, and only matters today. */
export function describeState({ state, check }: HabitDay, time: string | null, now: string): string {
  switch (state) {
    case "done":
      return check?.time ? `Done at ${check.time}` : "Done";
    case "late":
      return `Done at ${check!.time}, late`;
    case "missed":
      return "Missed";
    case "open":
      if (!time) return "Any time today";
      return now > time ? `Overdue since ${time}` : `By ${time}`;
    case "off":
      return "Day off";
  }
}
