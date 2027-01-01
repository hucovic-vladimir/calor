import { useMemo, useState } from "react";
import { Icon } from "../components/Icon.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { goBack, openScreen, path } from "../router.ts";
import { changeWorkout, saveWorkoutPlan, type WorkoutRecords } from "../storage/index.ts";
import type { Place, Workout } from "../types.ts";
import { describeMuscles } from "../workouts/describe.ts";
import { DEFAULT_ANSWERS } from "../workouts/draft.ts";
import { swapInPlan } from "../workouts/edit.ts";
import { ALL_MUSCLES, MUSCLES, type Exercise } from "../workouts/exercise.ts";
import { EXERCISES, findExercise } from "../workouts/exercises.ts";
import { addExercise, swapLogged, toLogged } from "../workouts/log.ts";
import { addedExercise, alternatives, replaceExercise } from "../workouts/plan.ts";
import { canDo } from "../workouts/weights.ts";

type Group = { label: string; exercises: Exercise[] };

const byMuscle = (exercises: Exercise[]): Group[] =>
  ALL_MUSCLES.map((muscle) => ({ label: MUSCLES[muscle], exercises: exercises.filter(({ muscles }) => muscles[0] === muscle) }));

const isMatch = (exercise: Exercise, query: string): boolean => {
  const text = `${exercise.name} ${describeMuscles(exercise)}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
};

/** Every exercise, to read about or to add to a workout. */
export function AllExercises({ records, workout }: { records: WorkoutRecords; workout: Workout | undefined }) {
  const { places, plan, workouts } = records;
  const place = places.find(({ id }) => id === workout?.placeId);
  const [query, setQuery] = useState("");
  const groups = useMemo(() => {
    const found = EXERCISES.filter((exercise) => (!place || canDo(exercise, place)) && isMatch(exercise, query.trim()));
    const lastDone = [...new Set(workouts.flatMap(({ exercises }) => exercises.map(({ exerciseId }) => exerciseId)))];
    const known = lastDone.flatMap((id) => found.find((exercise) => exercise.id === id) ?? []);
    return [{ label: "Done before", exercises: known }, ...byMuscle(found)];
  }, [place, query, workouts]);

  async function choose(exercise: Exercise) {
    if (!workout) return openScreen(path("/exercise", { id: exercise.id }));
    const planned = place
      ? addedExercise(exercise, place, plan?.answers ?? DEFAULT_ANSWERS)
      : { exerciseId: exercise.id, sets: 3, range: exercise.range ?? ([8, 12] as [number, number]), restSeconds: 90 };
    await changeWorkout(workout.id, (current) => addExercise(current, toLogged(planned, planned.sets, place, workouts)));
    goBack(path("/workout", { id: workout.id }));
  }

  return (
    <>
      <ScreenHeader
        title={workout ? "Add exercise" : "All exercises"}
        detail={place ? `What you can do at: ${place.name}` : null}
        back={workout ? path("/workout", { id: workout.id }) : "/workouts"}
      />
      <main>
        <div className="search-box">
          <input
            type="search"
            aria-label="Search exercises"
            placeholder="Name or muscle"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </div>
        <Groups groups={groups} onChoose={choose} opens={!workout} empty="No exercise found." />
      </main>
    </>
  );
}

type SwapProps = {
  records: WorkoutRecords;
  from: Exercise;
  place: Place | undefined;
  /** The workout going on, or `undefined` when only the plan changes. */
  target: { workout: Workout; index: number } | undefined;
  /** The day of the plan that has the exercise, or `null`. */
  weekday: number | null;
};

/** Other exercises for the same muscles. */
export function SwapExercise({ records, from, place, target, weekday }: SwapProps) {
  const { plan, workouts } = records;
  const [forGood, setForGood] = useState(!target);
  const answers = plan?.answers ?? DEFAULT_ANSWERS;
  const groups = useMemo(() => {
    const day = plan?.workouts.find((workout) => workout.weekday === weekday)?.exercises ?? [];
    const used = new Set((target?.workout.exercises ?? day).map(({ exerciseId }) => exerciseId));
    const isFree = ({ id }: Exercise) => !used.has(id);
    const { same, similar } = place
      ? alternatives(from, place, answers, plan?.hidden)
      : { same: EXERCISES.filter(({ movement, id }) => movement === from.movement && id !== from.id), similar: [] };
    return [
      { label: "Closest", exercises: same.filter(isFree) },
      { label: "Also for the same muscles", exercises: similar.filter(isFree) },
    ];
  }, [plan, answers, from, place, target, weekday]);

  async function choose(exercise: Exercise) {
    if (plan && place && weekday !== null && forGood) await saveWorkoutPlan(swapInPlan(plan, weekday, from.id, exercise, place));
    if (target) {
      const { workout, index } = target;
      const current = workout.exercises[index]!;
      const sets = current.sets.length;
      const base = { ...current, sets };
      const planned = place
        ? replaceExercise(base, exercise, place, answers)
        : { ...base, exerciseId: exercise.id, range: exercise.range ?? current.range };
      await changeWorkout(workout.id, (saved) => swapLogged(saved, index, toLogged(planned, sets, place, workouts)));
    }
    goBack("/workouts");
  }

  return (
    <>
      <ScreenHeader title={`Swap ${from.name}`} detail={place ? `What you can do at: ${place.name}` : null} back="/workouts" />
      <main>
        {target && weekday !== null && (
          <div className="segments" role="group" aria-label="How long">
            <button type="button" aria-pressed={!forGood} onClick={() => setForGood(false)}>
              Just today
            </button>
            <button type="button" aria-pressed={forGood} onClick={() => setForGood(true)}>
              From now on
            </button>
          </div>
        )}
        <Groups groups={groups} onChoose={choose} empty="There's nothing else for these muscles with the equipment you have here." />
      </main>
    </>
  );
}

/** What the swap list was opened for, or `null` if that's gone. */
export function findSwap(
  { places, plan, workouts }: WorkoutRecords,
  { workoutId, index, weekday, exerciseId }: { workoutId: string | null; index: number; weekday: number; exerciseId: string | null },
): Omit<SwapProps, "records"> | null {
  if (workoutId !== null) {
    const workout = workouts.find(({ id }) => id === workoutId);
    const from = findExercise(workout?.exercises[index]?.exerciseId ?? "");
    if (!workout || !from) return null;
    const isPlanned = plan?.workouts.some(
      (planned) => planned.weekday === workout.plannedFor && planned.exercises.some((item) => item.exerciseId === from.id),
    );
    const place = places.find(({ id }) => id === workout.placeId);
    return { from, place, target: { workout, index }, weekday: isPlanned ? workout.plannedFor : null };
  }
  const planned = plan?.workouts.find((workout) => workout.weekday === weekday);
  const from = findExercise(exerciseId ?? "");
  if (!planned || !from) return null;
  return { from, place: places.find(({ id }) => id === planned.placeId), target: undefined, weekday };
}

type GroupsProps = {
  groups: Group[];
  onChoose: (exercise: Exercise) => void;
  /** Choosing one opens it, instead of using it. */
  opens?: boolean;
  empty: string;
};

function Groups({ groups, onChoose, opens = false, empty }: GroupsProps) {
  const shown = groups.filter(({ exercises }) => exercises.length > 0);
  if (shown.length === 0) return <p className="empty">{empty}</p>;
  return shown.map(({ label, exercises }) => (
    <section key={label}>
      <div className="list-heading">
        <h2>{label}</h2>
      </div>
      <ul className="food-list" aria-label={label}>
        {exercises.map((exercise) => (
          <li key={exercise.id}>
            <button type="button" className="food-row" onClick={() => onChoose(exercise)}>
              <span className="food-text">
                <span className="food-name">{exercise.name}</span>
                <span className="muted">{describeMuscles(exercise)}</span>
              </span>
              {opens && (
                <span className="row-end">
                  <Icon name="forward" />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  ));
}
