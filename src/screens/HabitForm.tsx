import { useState, type FormEvent } from "react";
import { Field, SelectField } from "../components/Field.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { WeekdayPicker } from "../components/WeekdayPicker.tsx";
import { localDay } from "../dates.ts";
import { changeSchedule, currentSchedule, DEFAULT_REMINDERS, describeDays, EVERY_DAY } from "../habits/habits.ts";
import { describeMinutes, describeReminders } from "../habits/reminders.ts";
import { closeToTab, goBack, path } from "../router.ts";
import { addHabit, deleteHabit, updateHabit } from "../storage/index.ts";
import type { Habit, HabitCheck, HabitReminders } from "../types.ts";

const MAX_NAME_LENGTH = 60;

type Tab = "habit" | "advanced";
const TABS: [Tab, string][] = [
  ["habit", "Habit"],
  ["advanced", "Advanced"],
];

const BEFORE_MINUTES = [5, 10, 15, 30, 45, 60, 120, 180];
const REPEAT_MINUTES = [15, 30, 45, 60, 120, 180];
const REPEAT_COUNTS = [1, 3, 5];

type Props = {
  /** `undefined` for a new one. */
  habit: Habit | undefined;
  /** For a new habit that follows the workout plan: its training days. */
  trainingDays?: number[] | undefined;
  onDeleted?: (checks: HabitCheck[]) => void;
};

/** Adds or edits a habit. */
export function HabitForm({ habit, trainingDays, onDeleted }: Props) {
  const rules = habit && currentSchedule(habit);
  const [tab, setTab] = useState<Tab>("habit");
  const [name, setName] = useState(habit?.name ?? (trainingDays ? "Workout" : ""));
  const [time, setTime] = useState(rules?.time ?? "");
  const [weekdays, setWeekdays] = useState(rules?.weekdays ?? trainingDays ?? EVERY_DAY);
  const [follows, setFollows] = useState(habit ? habit.follows : trainingDays && ("workouts" as const));
  const [reminders, setReminders] = useState(habit?.reminders ?? DEFAULT_REMINDERS);
  const [nameError, setNameError] = useState<string | null>(null);
  const [daysError, setDaysError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const trimmed = name.trim();
    if (trimmed === "") {
      setTab("habit");
      setNameError("Enter a name.");
      return;
    }
    if (weekdays.length === 0) {
      setTab("advanced");
      setDaysError("Choose at least one day.");
      return;
    }
    setSaving(true);
    setFailed(false);
    const schedule = changeSchedule(habit?.schedule ?? [], localDay(), { time: time || null, weekdays });
    const input = { name: trimmed, schedule, reminders, ...(follows && { follows }) };
    try {
      if (habit) {
        await updateHabit(habit.id, input);
        goBack(path("/habit", { id: habit.id }));
      } else {
        await addHabit(input);
        closeToTab("/habits");
      }
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const changeDays = (next: number[]) => {
    setDaysError(null);
    setWeekdays(next);
  };

  return (
    <>
      <ScreenHeader title={habit ? "Edit habit" : "New habit"} back={habit ? path("/habit", { id: habit.id }) : "/habits"} />
      <main>
        <form className="form habit-form" onSubmit={submit} noValidate>
          <div className="segments" role="group" aria-label="Settings">
            {TABS.map(([item, label]) => (
              <button key={item} type="button" aria-pressed={item === tab} onClick={() => setTab(item)}>
                {label}
              </button>
            ))}
          </div>

          {tab === "habit" ? (
            <>
              <Field
                label="Name"
                autoFocus={!habit && !trainingDays}
                autoCapitalize="sentences"
                maxLength={MAX_NAME_LENGTH}
                value={name}
                error={nameError}
                onValueChange={(value) => {
                  setName(value);
                  setNameError(null);
                }}
              />
              <Field label="Do it by" type="time" value={time} onValueChange={setTime} />
              <p className="muted">
                {time ? "" : "Without a time, you can do it any time that day, and there are no reminders. "}
                On your list {describeDays(weekdays)}.{time && ` ${describeReminders(reminders)}`}
              </p>
            </>
          ) : (
            <>
              {follows ? (
                <fieldset>
                  <legend>Days</legend>
                  <p className="muted">
                    Your training days: {describeDays(weekdays)}. They change with your workout plan, and finishing the workouts
                    of a day checks it off.
                  </p>
                  <button type="button" className="secondary" onClick={() => setFollows(undefined)}>
                    Choose other days
                  </button>
                </fieldset>
              ) : (
                <WeekdayPicker label="Days" weekdays={weekdays} error={daysError} onChange={changeDays} />
              )}
              <fieldset>
                <legend>Reminders</legend>
                {time ? (
                  <ReminderFields value={reminders} onChange={setReminders} />
                ) : (
                  <p className="muted">They need a time. Set one on the Habit tab.</p>
                )}
              </fieldset>
            </>
          )}

          {failed && (
            <p className="error" role="alert">
              This couldn't be saved on your device. Try again.
            </p>
          )}
          {habit && <p className="muted">New days and times count from today. Past days stay as they are.</p>}
          <button type="submit" className="primary" disabled={saving}>
            Save
          </button>
          {habit && (
            <button
              type="button"
              className="secondary danger"
              onClick={async () => {
                const checks = await deleteHabit(habit.id);
                onDeleted?.(checks);
                closeToTab("/habits");
              }}
            >
              Delete habit and its history
            </button>
          )}
        </form>
      </main>
    </>
  );
}

/** Short enough for half a phone's width. */
const shortMinutes = (minutes: number): string => (minutes % 60 === 0 ? describeMinutes(minutes) : `${minutes} min`);

const minuteOptions = (choices: number[], current: number | null, describe: (minutes: number) => string) => {
  // An imported habit can have a value that isn't offered here.
  const all = current === null || choices.includes(current) ? choices : [...choices, current].sort((a, b) => a - b);
  return [{ value: null, label: "Off" }, ...all.map((value) => ({ value, label: describe(value) }))];
};

function ReminderFields({ value, onChange }: { value: HabitReminders; onChange: (value: HabitReminders) => void }) {
  const { beforeMinutes, atTime, repeatMinutes, maxRepeats } = value;
  const counts = maxRepeats === null || REPEAT_COUNTS.includes(maxRepeats) ? REPEAT_COUNTS : [...REPEAT_COUNTS, maxRepeats];
  return (
    <div className="field-grid reminder-fields">
      <SelectField
        label="Before the time"
        options={minuteOptions(BEFORE_MINUTES, beforeMinutes, shortMinutes)}
        value={beforeMinutes}
        onChange={(minutes) => onChange({ ...value, beforeMinutes: minutes })}
      />
      <SelectField
        label="At the time"
        options={[
          { value: false, label: "Off" },
          { value: true, label: "On" },
        ]}
        value={atTime}
        onChange={(on) => onChange({ ...value, atTime: on })}
      />
      <SelectField
        label="Again if not done"
        options={minuteOptions(REPEAT_MINUTES, repeatMinutes, (minutes) => (minutes === 60 ? "Every hour" : `Every ${shortMinutes(minutes)}`))}
        value={repeatMinutes}
        onChange={(minutes) => onChange({ ...value, repeatMinutes: minutes })}
      />
      {repeatMinutes !== null && (
        <SelectField
          label="Stop repeating"
          options={[
            { value: null, label: "At midnight" },
            ...counts.map((count) => ({ value: count, label: count === 1 ? "After 1 time" : `After ${count} times` })),
          ]}
          value={maxRepeats}
          onChange={(count) => onChange({ ...value, maxRepeats: count })}
        />
      )}
    </div>
  );
}
