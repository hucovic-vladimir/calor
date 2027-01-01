import { useState } from "react";
import { Icon } from "../components/Icon.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { dayName } from "../habits/habits.ts";
import { openScreen, path, replaceScreen } from "../router.ts";
import { addWorkout, type WorkoutRecords } from "../storage/index.ts";
import { describeTarget, pairClass } from "../workouts/describe.ts";
import { findExercise } from "../workouts/exercises.ts";
import { startPlanned, suggestFor } from "../workouts/log.ts";
import { estimateMinutes, setsOn } from "../workouts/plan.ts";

type Props = { weekday: number; today: string; records: WorkoutRecords };

/** What a workout will be, before it starts. */
export function PlannedWorkout({ weekday, today, records }: Props) {
  const { places, plan, workouts } = records;
  const [failed, setFailed] = useState(false);
  const planned = plan?.workouts.find((workout) => workout.weekday === weekday);
  if (!plan || !planned) {
    return (
      <>
        <ScreenHeader title="Workout" back="/workouts" />
        <main>
          <p className="empty">This workout isn't in your plan any more.</p>
        </main>
      </>
    );
  }
  const place = places.find(({ id }) => id === planned.placeId);
  const active = workouts.find(({ finishedAt }) => finishedAt === null);
  const exercises = planned.exercises.map((exercise) => ({ ...exercise, sets: setsOn(exercise, plan, today) }));
  const isEasyStart = exercises.some(({ sets }, index) => sets < planned.exercises[index]!.sets);

  async function start() {
    try {
      const workout = startPlanned(planned!, plan!, place, workouts, new Date());
      await addWorkout(workout);
      replaceScreen(path("/workout", { id: workout.id }));
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <ScreenHeader
        title={planned.name}
        detail={[dayName(weekday), ...(place ? [place.name] : []), `about ${estimateMinutes(exercises)} min`].join(" · ")}
        back="/workouts"
      />
      <main className="form">
        {isEasyStart && <p className="muted">2 sets of each for the first 2 weeks, so you don't get too sore. Then there will be more.</p>}
        <ul className="food-list" aria-label="Exercises">
          {exercises.map((exercise, index) => {
            const known = findExercise(exercise.exerciseId);
            const kg = suggestFor(exercise, exercise.sets, place, workouts)?.kg;
            return (
              <li key={index} className={pairClass(exercises, index)}>
                <button
                  type="button"
                  className="food-row"
                  disabled={!known}
                  onClick={() => openScreen(path("/exercise", { id: exercise.exerciseId, day: String(weekday) }))}
                >
                  <span className="food-text">
                    <span className="food-name">{known?.name ?? exercise.exerciseId}</span>
                    <span className="muted">
                      {describeTarget(exercise, exercise.sets)}
                      {kg ? ` · ${kg.toLocaleString("en-GB")} kg` : ""}
                    </span>
                  </span>
                  <span className="row-end">
                    <Icon name="forward" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {exercises.some(({ paired }) => paired) && (
          <p className="muted">A line on the left marks a pair: switch between the two after each set.</p>
        )}
        {failed && (
          <p className="error" role="alert">
            This couldn't be saved on your device. Try again.
          </p>
        )}
      </main>
      <div className="action-bar">
        {active ? (
          <>
            <span>Finish {active.name} first.</span>
            <button type="button" className="primary" onClick={() => replaceScreen(path("/workout", { id: active.id }))}>
              Open it
            </button>
          </>
        ) : (
          <button type="button" className="primary wide" onClick={start}>
            Start workout
          </button>
        )}
      </div>
    </>
  );
}
