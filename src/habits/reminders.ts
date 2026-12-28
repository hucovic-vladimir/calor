import { addDays, localDay } from "../dates.ts";
import type { Habit, HabitReminders } from "../types.ts";
import { checkKey, isScheduled, scheduleOn, type Checks } from "./habits.ts";

/** If the app isn't opened for longer, reminders stop. */
export const DAYS_AHEAD = 14;
/** Names from an import can be longer than the form allows, and a notification has little room. */
const MAX_NAME_LENGTH = 60;
const MAX_NAMES = 10;

const MINUTE_MS = 60_000;

export type Reminder = { at: Date; title: string; body: string };

type Kind = "before" | "now" | "overdue";
type Due = { at: number; habit: Habit; time: string; kind: Kind };

/** Every reminder after `now`, sorted by time. Reminders for the same minute are combined. */
export function planReminders(habits: Habit[], checks: Checks, now: Date, daysAhead = DAYS_AHEAD): Reminder[] {
  const today = localDay(now);
  const until = now.getTime() + daysAhead * 86_400_000;
  const byTime = new Map<number, Due[]>();
  // One day more, because a reminder ahead of the time can be on the day before.
  for (let index = 0; index <= daysAhead + 1; index++) {
    const day = addDays(today, index);
    for (const habit of habits) {
      if (!isScheduled(habit, day) || checks.has(checkKey(habit.id, day))) continue;
      const time = scheduleOn(habit, day)!.time;
      if (time === null) continue;
      for (const { at, kind } of timesOn(day, time, habit.reminders)) {
        if (at <= now.getTime() || at > until) continue;
        const sameTime = byTime.get(at);
        const due = { at, habit, time, kind };
        if (sameTime) sameTime.push(due);
        else byTime.set(at, [due]);
      }
    }
  }
  return [...byTime].sort(([a], [b]) => a - b).map(([at, due]) => ({ at: new Date(at), ...describe(due) }));
}

function timesOn(day: string, time: string, reminders: HabitReminders): { at: number; kind: Kind }[] {
  const { beforeMinutes, atTime, repeatMinutes, maxRepeats } = reminders;
  const due = localMoment(day, time);
  const midnight = localMoment(addDays(day, 1), "00:00");
  const times: { at: number; kind: Kind }[] = [];
  if (beforeMinutes !== null) times.push({ at: due - beforeMinutes * MINUTE_MS, kind: "before" });
  if (atTime) times.push({ at: due, kind: "now" });
  if (repeatMinutes !== null) {
    for (let count = 1; count <= (maxRepeats ?? Infinity); count++) {
      const at = due + count * repeatMinutes * MINUTE_MS;
      if (at >= midnight) break;
      times.push({ at, kind: "overdue" });
    }
  }
  return times;
}

/** In the phone's time zone, also on days when the clocks change. */
function localMoment(day: string, time: string): number {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Date(year, month - 1, date, hours, minutes).getTime();
}

function describe(due: Due[]): Pick<Reminder, "title" | "body"> {
  const [first] = due;
  if (due.length === 1) return { title: nameOf(first!), body: describeOne(first!) };
  const names = due.slice(0, MAX_NAMES).map((item) => `${nameOf(item)} ${item.kind === "overdue" ? "(overdue)" : `(${item.time})`}`);
  const more = due.length - names.length;
  return { title: `${due.length} habits to do`, body: names.join(", ") + (more > 0 ? ` and ${more} more` : "") };
}

function describeOne({ habit, time, kind }: Due): string {
  if (kind === "before") return `Due at ${time}, in ${describeMinutes(habit.reminders.beforeMinutes!)}`;
  return kind === "now" ? `Due now, at ${time}` : `Not checked off yet. It was due at ${time}.`;
}

const nameOf = ({ habit: { name } }: Due): string =>
  name.length > MAX_NAME_LENGTH ? `${name.slice(0, MAX_NAME_LENGTH - 1)}…` : name;

/** For example "1 hour" or "45 minutes". */
export function describeMinutes(minutes: number): string {
  if (minutes % 60 !== 0) return `${minutes} minutes`;
  return minutes === 60 ? "1 hour" : `${minutes / 60} hours`;
}

/** For example "Reminders 1 hour before, at the time, then every hour until it's done." */
export function describeReminders({ beforeMinutes, atTime, repeatMinutes, maxRepeats }: HabitReminders): string {
  const parts = [];
  if (beforeMinutes !== null) parts.push(`${describeMinutes(beforeMinutes)} before`);
  if (atTime) parts.push("at the time");
  if (repeatMinutes !== null) {
    const length = describeMinutes(repeatMinutes);
    const start = parts.length > 0 ? "then" : "after the time";
    const every = `${start} every ${repeatMinutes === 60 ? "hour" : length}`;
    if (maxRepeats === 1) parts.push(`${start} once more after ${length}`);
    else parts.push(maxRepeats === null ? `${every} until it's done` : `${every}, ${maxRepeats} times`);
  }
  return parts.length > 0 ? `Reminders ${parts.join(", ")}.` : "No reminders.";
}

export const hasReminders = ({ beforeMinutes, atTime, repeatMinutes }: HabitReminders): boolean =>
  beforeMinutes !== null || atTime || repeatMinutes !== null;
