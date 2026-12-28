import { currentSchedule } from "../habits/habits.ts";
import { pushSupport } from "../habits/push.ts";
import { useReminderSync } from "../habits/reminder-sync.ts";
import { hasReminders } from "../habits/reminders.ts";
import { dismissReminderCard, useReminderCardDismissed, useReminderDevice } from "../storage/index.ts";
import type { Habit } from "../types.ts";
import { INSTALL_TEXT, TurnOnReminders } from "./ReminderSection.tsx";

/** Offers reminders once there's a habit that could have them, and says when they're out of step. */
export function ReminderCard({ habits }: { habits: Habit[] }) {
  const device = useReminderDevice();
  const dismissed = useReminderCardDismissed();
  const { status } = useReminderSync();
  if (device) {
    if (status === "blocked") return <p className="note">Reminders are blocked in this device's settings.</p>;
    if (status !== "failed") return null;
    return <p className="note">Your last changes couldn't be sent, so reminders can still come for habits you've done.</p>;
  }
  const support = pushSupport();
  const wanted = habits.some((habit) => currentSchedule(habit).time !== null && hasReminders(habit.reminders));
  if (device === undefined || dismissed !== false || !wanted || support === "unsupported") return null;
  return (
    <aside className="card" aria-label="Reminders">
      <p>
        <strong>Get reminders for your habits?</strong> They also come when the app is closed, and stop when you check the
        habit off.
      </p>
      {support === "install" && <p>{INSTALL_TEXT}</p>}
      {support === "supported" && <TurnOnReminders />}
      <button type="button" className="secondary" onClick={() => void dismissReminderCard()}>
        Not now
      </button>
    </aside>
  );
}
