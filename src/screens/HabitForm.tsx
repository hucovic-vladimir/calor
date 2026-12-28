import { useState, type FormEvent } from "react";
import { Field } from "../components/Field.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { localDay } from "../dates.ts";
import { changeSchedule, currentSchedule, dayName, DEFAULT_REMINDERS, describeDays, EVERY_DAY } from "../habits/habits.ts";
import { closeToTab, goBack, path } from "../router.ts";
import { addHabit, deleteHabit, updateHabit } from "../storage/index.ts";
import type { Habit, HabitCheck } from "../types.ts";

const MAX_NAME_LENGTH = 60;

type Tab = "habit" | "advanced";
const TABS: [Tab, string][] = [
  ["habit", "Habit"],
  ["advanced", "Advanced"],
];

type Props = {
  /** `undefined` for a new one. */
  habit: Habit | undefined;
  onDeleted?: (checks: HabitCheck[]) => void;
};

/** Adds or edits a habit. */
export function HabitForm({ habit, onDeleted }: Props) {
  const rules = habit && currentSchedule(habit);
  const [tab, setTab] = useState<Tab>("habit");
  const [name, setName] = useState(habit?.name ?? "");
  const [time, setTime] = useState(rules?.time ?? "");
  const [weekdays, setWeekdays] = useState(rules?.weekdays ?? EVERY_DAY);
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
    const input = { name: trimmed, schedule, reminders: habit?.reminders ?? DEFAULT_REMINDERS };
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

  const toggleDay = (weekday: number) => {
    setDaysError(null);
    setWeekdays((current) =>
      current.includes(weekday) ? current.filter((item) => item !== weekday) : [...current, weekday].sort((a, b) => a - b),
    );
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
                autoFocus={!habit}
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
                {time ? "" : "Without a time, you can do it any time that day. "}
                On your list {describeDays(weekdays)}.
              </p>
            </>
          ) : (
            <fieldset aria-describedby={daysError ? "days-error" : undefined}>
              <legend>Days</legend>
              <div className="weekdays">
                {EVERY_DAY.map((weekday) => (
                  <button
                    key={weekday}
                    type="button"
                    aria-pressed={weekdays.includes(weekday)}
                    onClick={() => toggleDay(weekday)}
                  >
                    {dayName(weekday)}
                  </button>
                ))}
              </div>
              {daysError && (
                <p id="days-error" className="error" role="alert">
                  {daysError}
                </p>
              )}
            </fieldset>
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
