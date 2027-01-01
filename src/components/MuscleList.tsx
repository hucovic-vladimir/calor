import { ALL_MUSCLES, MUSCLES } from "../workouts/exercise.ts";
import type { MuscleSets } from "../workouts/plan.ts";
import { formatSets } from "../workouts/describe.ts";
import { Meter } from "./Meter.tsx";

/** Weekly sets for each muscle, out of those planned or wanted. */
export function MuscleList({ sets, goals, label }: { sets: MuscleSets; goals: MuscleSets; label: string }) {
  return (
    <ul className="muscle-list" aria-label={label}>
      {ALL_MUSCLES.filter((muscle) => goals[muscle] > 0 || sets[muscle] > 0).map((muscle) => (
        <li key={muscle}>
          <span>{MUSCLES[muscle]}</span>
          <Meter value={sets[muscle]} goal={Math.max(goals[muscle], 1)} />
          <span className="muted">
            {formatSets(sets[muscle])} of {formatSets(goals[muscle])}
          </span>
        </li>
      ))}
    </ul>
  );
}
