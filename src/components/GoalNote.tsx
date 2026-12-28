import { hasReachedTarget, type Measurement } from "../goals/measure.ts";
import type { GoalPlan, Goals, WeighIn } from "../types.ts";
import { CorrectionNote } from "./CorrectionNote.tsx";
import { PlanEndedNote } from "./PlanEndedNote.tsx";

export type PreviousGoals = { plan: GoalPlan | null; goals: Goals };

type Props = {
  today: string;
  goals: Goals;
  plan: GoalPlan | null;
  weighIns: WeighIn[];
  measured: Measurement | null | undefined;
  /** Gets what was set before, for undoing it. */
  onUpdated: (previous: PreviousGoals) => void;
};

/** The one thing on Today that says the calculated goals should change, if they should. */
export function GoalNote({ today, goals, plan, weighIns, measured, onUpdated }: Props) {
  if (!plan) return null;
  const passed = plan.target !== null && today > plan.target.day;
  if (plan.target && (passed || hasReachedTarget(plan, weighIns, today))) {
    return <PlanEndedNote target={plan.target} passed={passed} />;
  }
  return measured ? <CorrectionNote {...{ today, plan, goals, measured, onUpdated }} /> : null;
}
