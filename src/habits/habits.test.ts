import { describe, expect, it } from "vitest";
import { addDays } from "../dates.ts";
import type { Habit, HabitCheck, HabitSchedule } from "../types.ts";
import {
  changeSchedule,
  countDays,
  DEFAULT_REMINDERS,
  describeDays,
  describeState,
  EVERY_DAY,
  habitDay,
  habitDays,
  habitsOn,
  indexChecks,
} from "./habits.ts";

const TODAY = "2026-12-30"; // A Wednesday.

const habit = (id: string, schedule: Partial<HabitSchedule>[], createdAt = "2026-12-01"): Habit => ({
  id,
  name: id,
  schedule: schedule.map((item) => ({ from: "2026-12-01", time: "08:00", weekdays: EVERY_DAY, ...item })),
  reminders: DEFAULT_REMINDERS,
  createdAt,
  updatedAt: createdAt,
});
const check = (habitId: string, date: string, time: string | null = "07:30"): HabitCheck => ({ habitId, date, time, updatedAt: date });
const stateOn = (item: Habit, day: string, checks: HabitCheck[] = []) => habitDay(item, indexChecks(checks), day, TODAY).state;

describe("the state of a day", () => {
  const read = habit("read", [{}]);

  it("is done up to the time, and late after it", () => {
    expect(stateOn(read, TODAY, [check("read", TODAY, "08:00")])).toBe("done");
    expect(stateOn(read, TODAY, [check("read", TODAY, "08:01")])).toBe("late");
    expect(stateOn(read, TODAY, [check("read", TODAY, "00:10")])).toBe("done");
  });

  it("is never late without a time, or if it was checked off on a later day", () => {
    expect(stateOn(habit("read", [{ time: null }]), TODAY, [check("read", TODAY, "23:59")])).toBe("done");
    expect(stateOn(read, "2026-12-29", [check("read", "2026-12-29", null)])).toBe("done");
  });

  it("is missed only once the day is over", () => {
    expect(stateOn(read, "2026-12-29")).toBe("missed");
    expect(stateOn(read, TODAY)).toBe("open");
  });

  it("is off on other weekdays and before the habit existed", () => {
    const gym = habit("gym", [{ weekdays: [1, 3, 5] }]);
    expect(stateOn(gym, "2026-12-29")).toBe("off");
    expect(stateOn(gym, "2026-12-28")).toBe("missed");
    expect(stateOn(gym, TODAY)).toBe("open");
    expect(stateOn(read, "2026-11-30")).toBe("off");
  });

  it("only belongs to its own habit", () => {
    expect(stateOn(read, TODAY, [check("other", TODAY)])).toBe("open");
  });

  it("follows the rules of that day, not today's", () => {
    const moved = habit("read", [{ weekdays: [2] }, { from: "2026-12-28", time: "20:00" }]);
    expect(stateOn(moved, "2026-12-22")).toBe("missed"); // A Tuesday, with the old rules.
    expect(stateOn(moved, "2026-12-23")).toBe("off");
    expect(stateOn(moved, "2026-12-28")).toBe("missed"); // A Monday, with the new ones.
    expect(stateOn(moved, "2026-12-22", [check("read", "2026-12-22", "19:00")])).toBe("late");
    expect(stateOn(moved, "2026-12-29", [check("read", "2026-12-29", "19:00")])).toBe("done");
  });
});

describe("the list of a day", () => {
  it("is sorted by time, with any time last", () => {
    const habits = [
      habit("late", [{ time: "21:00" }]),
      habit("any", [{ time: null }]),
      habit("second", [{}], "2026-12-03"),
      habit("first", [{}], "2026-12-02"),
      habit("off", [{ weekdays: [7] }]),
    ];
    expect(habitsOn(habits, new Map(), TODAY, TODAY).map(({ id }) => id)).toEqual(["first", "second", "late", "any"]);
  });

  it("keeps a habit that was done before its days changed", () => {
    const gym = habit("gym", [{ from: TODAY, weekdays: [7] }]);
    expect(habitsOn([gym], new Map(), TODAY, TODAY)).toEqual([]);
    expect(habitsOn([gym], indexChecks([check("gym", TODAY)]), TODAY, TODAY)).toEqual([gym]);
  });
});

describe("countDays", () => {
  const count = (item: Habit, checks: HabitCheck[], days = 30) =>
    countDays(item, habitDays(item, indexChecks(checks), TODAY, days));

  it("leaves out days off, days before the habit, and today until it's done", () => {
    const gym = habit("gym", [{ from: "2026-12-16", weekdays: [1, 3, 5] }]);
    // The 16th, 18th, 21st, 23rd, 25th and 28th.
    const done = [check("gym", "2026-12-16"), check("gym", "2026-12-21", "09:00"), check("gym", "2026-12-28", null)];
    expect(count(gym, done)).toEqual({ done: 3, of: 6, onTime: 1 });
    expect(count(gym, [...done, check("gym", TODAY)])).toEqual({ done: 4, of: 7, onTime: 2 });
  });

  it("has nothing to count on the first day", () => {
    expect(count(habit("new", [{ from: TODAY }]), [])).toEqual({ done: 0, of: 0, onTime: null });
  });

  it("only knows what was on time if there was a time to compare", () => {
    expect(count(habit("any", [{ time: null }]), [check("any", TODAY)]).onTime).toBeNull();
    expect(count(habit("read", [{}]), [check("read", "2026-12-29", null)]).onTime).toBeNull();
    expect(count(habit("read", [{}]), [check("read", "2026-12-29", "09:00")]).onTime).toBe(0);
  });

  it("ends with today and has one item per day across a year end", () => {
    const days = habitDays(habit("read", [{}]), new Map(), "2027-01-02", 5).map(({ day }) => day);
    expect(days).toEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
});

describe("changeSchedule", () => {
  const old: HabitSchedule = { from: "2026-12-01", time: "08:00", weekdays: EVERY_DAY };
  const evening = { time: "20:00", weekdays: EVERY_DAY };

  it("keeps the past and starts the new rules today", () => {
    expect(changeSchedule([old], TODAY, evening)).toEqual([old, { from: TODAY, ...evening }]);
  });

  it("changes nothing if the rules are the same", () => {
    expect(changeSchedule([old], TODAY, { time: "08:00", weekdays: [...EVERY_DAY] })).toEqual([old]);
  });

  it("replaces an earlier change from today, and can take it back", () => {
    const changed = changeSchedule([old], TODAY, evening);
    expect(changeSchedule(changed, TODAY, { time: null, weekdays: [6, 7] })).toEqual([
      old,
      { from: TODAY, time: null, weekdays: [6, 7] },
    ]);
    expect(changeSchedule(changed, TODAY, { time: "08:00", weekdays: EVERY_DAY })).toEqual([old]);
  });

  it("starts today for a new habit, also after correcting it the same day", () => {
    const first = changeSchedule([], TODAY, evening);
    expect(first).toEqual([{ from: TODAY, ...evening }]);
    expect(changeSchedule(first, TODAY, { time: null, weekdays: [1] })).toEqual([{ from: TODAY, time: null, weekdays: [1] }]);
  });

  it("starts tomorrow's change tomorrow", () => {
    const changed = changeSchedule([old], TODAY, evening);
    expect(changeSchedule(changed, addDays(TODAY, 1), { time: "09:00", weekdays: EVERY_DAY })).toHaveLength(3);
  });
});

describe("texts", () => {
  it("names the days", () => {
    expect(describeDays(EVERY_DAY)).toBe("every day");
    expect(describeDays([1, 2, 3, 4, 5])).toBe("Monday to Friday");
    expect(describeDays([6, 7])).toBe("weekends");
    expect(describeDays([1, 3, 5])).toBe("Mon, Wed, Fri");
  });

  it("says what's due and what's overdue", () => {
    const text = (state: "open" | "done" | "late" | "missed", now: string, time: string | null = "08:00", at: string | null = "07:42") =>
      describeState({ day: TODAY, state, check: check("read", TODAY, at) }, time, now);
    expect(text("open", "07:59")).toBe("By 08:00");
    expect(text("open", "08:00")).toBe("By 08:00");
    expect(text("open", "08:01")).toBe("Overdue since 08:00");
    expect(text("open", "23:00", null)).toBe("Any time today");
    expect(text("done", "12:00")).toBe("Done at 07:42");
    expect(text("done", "12:00", "08:00", null)).toBe("Done");
    expect(text("late", "12:00", "08:00", "09:10")).toBe("Done at 09:10, late");
    expect(text("missed", "12:00")).toBe("Missed");
  });
});
