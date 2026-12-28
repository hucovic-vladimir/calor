import { describe, expect, it } from "vitest";
import { localDay, localTime } from "../dates.ts";
import type { Habit, HabitCheck, HabitReminders } from "../types.ts";
import { DEFAULT_REMINDERS, EVERY_DAY, indexChecks } from "./habits.ts";
import { describeReminders, planReminders } from "./reminders.ts";

process.env.TZ = "Europe/Prague";

const NONE: HabitReminders = { beforeMinutes: null, atTime: false, repeatMinutes: null, maxRepeats: null };
const habit = (name: string, time: string | null, reminders: Partial<HabitReminders> = {}, weekdays = EVERY_DAY): Habit => ({
  id: name,
  name,
  schedule: [{ from: "2026-01-01", time, weekdays }],
  reminders: { ...DEFAULT_REMINDERS, ...reminders },
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
});
const check = (habitId: string, date: string): HabitCheck => ({ habitId, date, time: null, updatedAt: date });
/** On one day, unless more are asked for. */
const plan = (habits: Habit[], now: string, checks: HabitCheck[] = [], days = 1) =>
  planReminders(habits, indexChecks(checks), new Date(now), days);
const times = (reminders: { at: Date }[]) => reminders.map(({ at }) => `${localDay(at).slice(5)} ${localTime(at)}`);

describe("planReminders", () => {
  it("reminds before, at the time, and every hour until midnight", () => {
    const reminders = plan([habit("Read", "20:30")], "2026-12-29T10:00:00+01:00");
    expect(times(reminders)).toEqual(["12-29 19:30", "12-29 20:30", "12-29 21:30", "12-29 22:30", "12-29 23:30"]);
    expect(reminders.map(({ title }) => title)).toEqual(Array(5).fill("Read"));
    expect(reminders.slice(0, 3).map(({ body }) => body)).toEqual([
      "Due at 20:30, in 1 hour",
      "Due now, at 20:30",
      "Not checked off yet. It was due at 20:30.",
    ]);
  });

  it("sends 17 for a morning habit that is never checked off", () => {
    expect(plan([habit("Read", "08:00")], "2026-12-29T00:00:00+01:00").filter(({ at }) => localDay(at) === "2026-12-29")).toHaveLength(17);
  });

  it("leaves out what's in the past, done, off or without a time", () => {
    expect(times(plan([habit("Read", "20:30")], "2026-12-29T22:30:00+01:00"))[0]).toBe("12-29 23:30");
    const done = plan([habit("Read", "20:30")], "2026-12-29T10:00:00+01:00", [check("Read", "2026-12-29")], 2);
    expect(times(done)[0]).toBe("12-30 19:30");
    expect(plan([habit("Gym", "20:30", {}, [1, 3])], "2026-12-29T10:00:00+01:00")).toEqual([]);
    expect(plan([habit("Walk", null)], "2026-12-29T10:00:00+01:00", [], 14)).toEqual([]);
    expect(plan([habit("Read", "20:30", NONE)], "2026-12-29T10:00:00+01:00", [], 14)).toEqual([]);
  });

  it("follows each setting", () => {
    const at = (reminders: Partial<HabitReminders>) =>
      times(plan([habit("Read", "20:00", { ...NONE, ...reminders })], "2026-12-29T10:00:00+01:00"));
    expect(at({ beforeMinutes: 5 })).toEqual(["12-29 19:55"]);
    expect(at({ atTime: true })).toEqual(["12-29 20:00"]);
    expect(at({ repeatMinutes: 120 })).toEqual(["12-29 22:00"]); // Midnight belongs to the next day.
    expect(at({ repeatMinutes: 15, maxRepeats: 3 })).toEqual(["12-29 20:15", "12-29 20:30", "12-29 20:45"]);
  });

  it("can remind on the day before", () => {
    const early = habit("Sleep", "00:30", { ...NONE, beforeMinutes: 60 }, [3]); // Wednesday.
    expect(times(plan([early], "2026-12-29T10:00:00+01:00"))).toEqual(["12-29 23:30"]);
    expect(plan([early], "2026-12-29T10:00:00+01:00", [check("Sleep", "2026-12-30")])).toEqual([]);
  });

  it("keeps to local time when the clocks change", () => {
    const daily = habit("Read", "08:00", { ...NONE, atTime: true });
    const spring = plan([daily], "2027-03-27T12:00:00+01:00", [], 2);
    expect(spring.map(({ at }) => at.toISOString())).toEqual(["2027-03-28T06:00:00.000Z", "2027-03-29T06:00:00.000Z"]);
    const autumn = plan([daily], "2027-10-30T12:00:00+02:00", [], 2);
    expect(autumn.map(({ at }) => at.toISOString())).toEqual(["2027-10-31T07:00:00.000Z", "2027-11-01T07:00:00.000Z"]);
    // 25 hours long, so there's one hour more to repeat.
    const night = habit("Read", "00:00", { ...NONE, repeatMinutes: 60 });
    expect(plan([night], "2027-10-30T23:59:00+02:00", [], 2).filter(({ at }) => localDay(at) === "2027-10-31")).toHaveLength(24);
  });

  it("combines what is due in the same minute", () => {
    const habits = [habit("Read", "21:00"), habit("Stretch", "20:00"), habit("Vitamins", "22:00")];
    const at21 = plan(habits, "2026-12-29T20:30:00+01:00")[0]!;
    expect(times([at21])).toEqual(["12-29 21:00"]);
    expect(at21).toMatchObject({ title: "3 habits to do", body: "Read (21:00), Stretch (overdue), Vitamins (22:00)" });
  });

  it("keeps the text short with many or long names", () => {
    const many = Array.from({ length: 14 }, (_, index) => habit(`${index}${"x".repeat(200)}`, "21:00", { ...NONE, atTime: true }));
    const [reminder] = plan(many, "2026-12-29T20:30:00+01:00");
    expect(reminder!.title).toBe("14 habits to do");
    expect(reminder!.body).toMatch(/ and 4 more$/);
    expect(reminder!.body.length).toBeLessThan(800);
    expect(plan([many[0]!], "2026-12-29T20:30:00+01:00")[0]!.title).toHaveLength(60);
  });

  it("stops after 14 days", () => {
    const daily = plan([habit("Read", "08:00", { ...NONE, atTime: true })], "2026-12-29T10:00:00+01:00", [], 14);
    expect(times(daily)).toHaveLength(14);
    expect(times(daily).at(-1)).toBe("01-12 08:00");
  });
});

it("describes the settings", () => {
  expect(describeReminders(DEFAULT_REMINDERS)).toBe("Reminders 1 hour before, at the time, then every hour until it's done.");
  expect(describeReminders(NONE)).toBe("No reminders.");
  expect(describeReminders({ ...NONE, beforeMinutes: 45 })).toBe("Reminders 45 minutes before.");
  expect(describeReminders({ ...NONE, repeatMinutes: 120, maxRepeats: 3 })).toBe("Reminders after the time every 2 hours, 3 times.");
  expect(describeReminders({ ...NONE, atTime: true, repeatMinutes: 15, maxRepeats: 1 })).toBe(
    "Reminders at the time, then once more after 15 minutes.",
  );
});
