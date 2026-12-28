import { formatFullDate } from "../dates.ts";
import { formatKg } from "../goals/plan.ts";
import { openScreen, path } from "../router.ts";
import { dismissPlanEnd, useDismissedPlanEnd } from "../storage/index.ts";
import type { GoalPlan } from "../types.ts";

type Props = {
  target: NonNullable<GoalPlan["target"]>;
  /** The target date is over. Otherwise, the target weight was reached before it. */
  passed: boolean;
};

/** After reaching the target, the calculated goals no longer fit, so they shouldn't just go on. */
export function PlanEndedNote({ target, passed }: Props) {
  const dismissed = useDismissedPlanEnd();
  if (dismissed === undefined || dismissed === target.day) return null;
  return (
    <aside className="card" aria-label="Goal plan">
      {passed ? (
        <p>
          <strong>Your target date has passed.</strong> Your goals were meant to reach {formatKg(target.weightKg)} by{" "}
          {formatFullDate(target.day)}. To stay at a weight, or to go on, you need different ones.
        </p>
      ) : (
        <p>
          <strong>You're at your target weight.</strong> Your goals were meant to get you to {formatKg(target.weightKg)}. To
          stay there, you need different ones.
        </p>
      )}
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
