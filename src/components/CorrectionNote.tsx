import { useMemo, useState } from "react";
import { daysBetween } from "../dates.ts";
import { suggestCorrection, type Correction, type Measurement } from "../goals/measure.ts";
import { formatAboutKcal, formatGrams, formatKcal } from "../numbers.ts";
import { MACRO_LABELS, MACROS } from "../nutrition.ts";
import { openScreen, path } from "../router.ts";
import { dismissCorrection, saveGoalPlan, useDismissedCorrection } from "../storage/index.ts";
import type { GoalPlan, Goals } from "../types.ts";
import type { PreviousGoals } from "./GoalNote.tsx";

/** "Not now" hides the note for this long. */
const DISMISSED_DAYS = 14;

type Props = {
  today: string;
  plan: GoalPlan;
  goals: Goals;
  measured: Measurement;
  onUpdated: (previous: PreviousGoals) => void;
};

/** Offers new goals when the weigh-ins and the food log show that the current ones are off. */
export function CorrectionNote({ today, plan, goals, measured, onUpdated }: Props) {
  const dismissed = useDismissedCorrection();
  const [failed, setFailed] = useState(false);
  const correction = useMemo(() => suggestCorrection(plan, goals, measured, today), [plan, goals, measured, today]);
  if (!correction || dismissed === undefined) return null;
  if (dismissed !== null && daysBetween(dismissed, today) < DISMISSED_DAYS) return null;

  async function update({ plan: next, result }: Correction) {
    setFailed(false);
    try {
      await saveGoalPlan(next, result.goals);
      onUpdated({ plan, goals });
    } catch {
      setFailed(true);
    }
  }

  const { uses, expected, result, simple } = correction;
  const macros = MACROS.map((macro) => `${MACRO_LABELS[macro].toLowerCase()} ${formatGrams(result.goals[macro])}`);
  return (
    <aside className="card" aria-label="Goal check">
      <p>
        <strong>Your calorie goal seems off.</strong> Your weigh-ins and food log say you use {formatAboutKcal(uses)} a day,
        not {formatKcal(Math.round(expected / 50) * 50)}.
      </p>
      <p>
        {simple
          ? `New goals: ${formatKcal(result.goals.kcal)} kcal${goals.kcal === null ? "" : ` instead of ${formatKcal(goals.kcal)}`}, with ${macros.join(", ")}.`
          : "Your target date doesn't fit that well any more. You can choose a later one."}
      </p>
      {failed && (
        <p className="error" role="alert">
          This couldn't be saved on your device. Try again.
        </p>
      )}
      <div className="button-row">
        {simple ? (
          <button type="button" className="primary" onClick={() => void update(correction)}>
            Update goals
          </button>
        ) : (
          <button type="button" className="primary" onClick={() => openScreen(path("/goal-plan", { use: "measured" }))}>
            See options
          </button>
        )}
        <button type="button" className="secondary" onClick={() => void dismissCorrection(today)}>
          Not now
        </button>
      </div>
    </aside>
  );
}
