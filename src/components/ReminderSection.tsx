import { useState } from "react";
import { localTime } from "../dates.ts";
import { pushSupport } from "../habits/push.ts";
import { sendTestReminder, turnOffReminders, turnOnReminders, useReminderSync } from "../habits/reminder-sync.ts";
import { useReminderDevice, type HabitRecords } from "../storage/index.ts";

export const INSTALL_TEXT = "They only work in the Home Screen app. In Safari, tap Share, then “Add to Home Screen”.";

const STATUS_TEXT = {
  idle: "On.",
  sending: "On.",
  sent: "On. Open the app at least once a week, or reminders can stop.",
  failed: "On, but your last changes couldn't be sent. The app tries again when it's open and online.",
  blocked: "Notifications are blocked. Allow them for Calor in this device's settings.",
};

/** The switch for habit reminders in the settings. */
export function ReminderSection({ records }: { records: HabitRecords | undefined }) {
  const device = useReminderDevice();
  const { status, testAt } = useReminderSync();
  const support = pushSupport();
  return (
    <section aria-labelledby="reminders-heading">
      <h2 id="reminders-heading">Habit reminders</h2>
      {device === null && support === "unsupported" && <p>This browser can't show reminders.</p>}
      {device === null && support === "install" && <p>{INSTALL_TEXT}</p>}
      {device === null && support === "supported" && <TurnOnReminders />}
      {device && records && (
        <>
          <p data-testid="reminder-status">{STATUS_TEXT[status]}</p>
          <div className="button-row">
            <button type="button" className="secondary" onClick={() => void sendTestReminder(device, records)}>
              Send a test
            </button>
            <button type="button" className="secondary" onClick={() => void turnOffReminders(device)}>
              Turn off
            </button>
          </div>
          <p role="status">
            {testAt && `The test should arrive at ${localTime(testAt)}, or a minute later. You can close the app.`}
          </p>
        </>
      )}
      <p className="muted">
        A server sends the reminders. It stores this device's notification address, the times and the encrypted texts, which
        only this device can read.
      </p>
    </section>
  );
}

export function TurnOnReminders() {
  const [error, setError] = useState<string | null>(null);

  async function turnOn() {
    setError(null);
    try {
      if (!(await turnOnReminders())) setError("Notifications are blocked. Allow them for Calor in this device's settings.");
    } catch {
      setError("Reminders couldn't be turned on. Check your connection and try again.");
    }
  }

  return (
    <>
      <button type="button" className="primary" onClick={() => void turnOn()}>
        Turn on reminders
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
