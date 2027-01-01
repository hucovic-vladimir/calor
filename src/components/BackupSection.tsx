import { useRef, useState } from "react";
import { BackupError, parseBackup, serializeBackup, type Backup, type BackupData, type ImportMode } from "../backup.ts";
import { formatFullDate, localDay } from "../dates.ts";
import { describePlan } from "../goals/plan.ts";
import { formatGrams, formatKcal } from "../numbers.ts";
import { MACRO_LABELS, MACROS } from "../nutrition.ts";
import { GOAL_LABELS } from "../workouts/plan.ts";
import { importData, saveLastExport, useBackupData, useLastExport } from "../storage/index.ts";

const REMINDER_DAYS = 30;

type Props = {
  /** Gets the data as it was before the import, for undoing it. */
  onImported: (message: string, previous: BackupData) => void;
};

export function BackupSection({ onImported }: Props) {
  const data = useBackupData();
  const lastExport = useLastExport();
  const fileInput = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Backup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function exportData(current: BackupData) {
    setError(null);
    const now = new Date();
    try {
      // No waiting before this: iPhones only open the share sheet directly from a tap.
      if (!(await shareOrDownload(serializeBackup(current, now), `calor-${localDay(now)}.json`))) return;
      await saveLastExport(now);
    } catch {
      setError("The export didn't work. Try again.");
    }
  }

  async function choose(file: File | undefined) {
    setError(null);
    setChosen(null);
    if (!file) return;
    try {
      setChosen(parseBackup(await file.text()));
    } catch (problem) {
      setError(problem instanceof BackupError ? problem.message : "This file couldn't be read. Nothing was imported.");
    }
  }

  async function confirm(backup: Backup, previous: BackupData, mode: ImportMode) {
    setBusy(true);
    try {
      await importData(backup, mode);
      setChosen(null);
      onImported(mode === "replace" ? "Data replaced" : "Data merged", previous);
    } catch {
      setError("The import didn't work, so nothing was changed. Try again.");
    }
    setBusy(false);
  }

  return (
    <section aria-labelledby="backup-heading">
      <h2 id="backup-heading">Backup</h2>
      {lastExport !== undefined && <LastExport date={lastExport} />}
      <div className="button-row">
        <button type="button" className="secondary" disabled={!data} onClick={() => data && exportData(data)}>
          Export
        </button>
        <button type="button" className="secondary" onClick={() => fileInput.current?.click()}>
          Import
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label="Choose an export file"
          hidden
          onChange={(event) => {
            void choose(event.currentTarget.files?.[0]);
            event.currentTarget.value = ""; // So the same file can be chosen again.
          }}
        />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {chosen && data && (
        <div className="card" role="group" aria-label="Import">
          <Contents backup={chosen} />
          <button type="button" className="primary" disabled={busy} onClick={() => confirm(chosen, data, "merge")}>
            Merge
          </button>
          <p className="muted">
            Adds the file to what's on this device. If an entry is in both, the one changed last is kept.
          </p>
          <button type="button" className="secondary danger" disabled={busy} onClick={() => confirm(chosen, data, "replace")}>
            Replace
          </button>
          <p className="muted">
            Deletes what's on this device first: {count(data.entries.length, "entry", "entries")},{" "}
            {count(data.userFoods.length, "added food", "added foods")}, {count(data.weights.length, "weigh-in", "weigh-ins")},{" "}
            {count(data.habits.length, "habit", "habits")} with their history,{" "}
            {count(data.workouts.length, "workout", "workouts")}, your workout plan and places, and your goals.
          </p>
          <button type="button" className="secondary" disabled={busy} onClick={() => setChosen(null)}>
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}

function LastExport({ date }: { date: Date | null }) {
  if (!date) return <p className="muted">Not exported yet. Your data is only on this device.</p>;
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  return (
    <>
      <p className="muted">Last export: {formatFullDate(localDay(date))}.</p>
      {days > REMINDER_DAYS && <p>That was {days} days ago. It's a good time to export again.</p>}
    </>
  );
}

function Contents({ backup }: { backup: Backup }) {
  const { entries, userFoods, goals, goalPlan, weights, habits, habitChecks, workoutPlan, workouts } = backup;
  const days = entries.map((entry) => entry.date).sort();
  const [first, last] = [days[0], days.at(-1)];
  const goalTexts = [
    ...(goals.kcal === null ? [] : [`${formatKcal(goals.kcal)} kcal`]),
    ...MACROS.flatMap((macro) => (goals[macro] === null ? [] : `${MACRO_LABELS[macro].toLowerCase()} ${formatGrams(goals[macro])}`)),
  ];
  return (
    <>
      <p>
        <strong>Export from {formatFullDate(localDay(new Date(backup.exportedAt)))}</strong>
      </p>
      <ul className="contents">
        <li>
          {count(entries.length, "entry", "entries")}
          {first && last && `, from ${formatFullDate(first)} to ${formatFullDate(last)}`}
        </li>
        <li>{count(userFoods.length, "added food", "added foods")}</li>
        {weights.length > 0 && <li>{count(weights.length, "weigh-in", "weigh-ins")}</li>}
        {habits.length > 0 && (
          <li>
            {count(habits.length, "habit", "habits")}, done {count(habitChecks.length, "time", "times")}
          </li>
        )}
        {workouts.length > 0 && <li>{count(workouts.length, "workout", "workouts")}</li>}
        {workoutPlan && <li>Workout plan: {GOAL_LABELS[workoutPlan.answers.goal].toLowerCase()}</li>}
        <li>{goalTexts.length > 0 ? `Goals: ${goalTexts.join(", ")}` : "No goals"}</li>
        {goalPlan && <li>{describePlan(goalPlan)}</li>}
      </ul>
    </>
  );
}

const count = (value: number, one: string, many: string): string =>
  `${value.toLocaleString("en-GB")} ${value === 1 ? one : many}`;

/** Returns false if the user closed the share sheet. */
async function shareOrDownload(text: string, name: string): Promise<boolean> {
  const file = new File([text], name, { type: "application/json" });
  // Phones and tablets only: a computer's share sheet has no option to save the file.
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (problem) {
      if (problem instanceof DOMException && problem.name === "AbortError") return false;
      throw problem;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}
