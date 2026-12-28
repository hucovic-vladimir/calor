import { formatFullDate } from "../dates.ts";
import { formatKg } from "../goals/plan.ts";
import { openScreen, path } from "../router.ts";
import { dismissPlanEnd, useDismissedPlanEnd, useGoalPlan } from "../storage/index.ts";

/** After the target date the calculated goals no longer fit, so they shouldn't just go on. */
export function PlanEndedNote({ today }: { today: string }) {
  const target = useGoalPlan()?.target;
  const dismissed = useDismissedPlanEnd();
  if (!target || dismissed === undefined || today <= target.day || dismissed === target.day) return null;
  return (
    <aside className="card" aria-label="Goal plan">
      <p>
        <strong>Your target date has passed.</strong> Your goals were meant to reach {formatKg(target.weightKg)} by{" "}
        {formatFullDate(target.day)}. To stay at a weight, or to go on, you need different ones.
      </p>
      <div className="button-row">
        <button type="button" className="primary" onClick={() => openScreen(path("/goal-plan"))}>
          Update goals
        </button>
        <button type="button" className="secondary" onClick={() => void dismissPlanEnd(target.day)}>
          Dismiss
        </button>
      </div>
    </aside>
  );
}
