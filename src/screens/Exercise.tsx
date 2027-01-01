import { ExerciseChart } from "../components/ExerciseChart.tsx";
import { ExternalLink } from "../components/ExternalLink.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { formatDay, relativeDay } from "../dates.ts";
import { goBack, path, replaceScreen } from "../router.ts";
import { changeWorkout, saveWorkoutPlan, type WorkoutRecords } from "../storage/index.ts";
import { describeMuscles, videoUrl } from "../workouts/describe.ts";
import { hideExercise, removeFromPlan } from "../workouts/edit.ts";
import { EQUIPMENT } from "../workouts/equipment.ts";
import { JOINTS, type Exercise as ExerciseInfo } from "../workouts/exercise.ts";
import { findExercise } from "../workouts/exercises.ts";
import { withoutExercise } from "../workouts/log.ts";
import { bestOf, describeSets, historyOf } from "../workouts/progress.ts";

const SHOWN_TIMES = 20;

type Props = {
  id: string;
  today: string;
  records: WorkoutRecords;
  /** The weekday of the plan it was opened from, if so. */
  weekday: number | null;
  /** The workout going on that it was opened from, if so. */
  workoutId: string | null;
  index: number | null;
  onUndoable: (message: string, undo: () => Promise<void>) => void;
};

/** How to do an exercise, and how it went so far. */
export function Exercise({ id, today, records, weekday, workoutId, index, onUndoable }: Props) {
  const { places, plan, workouts } = records;
  const exercise = findExercise(id);
  const history = historyOf(id, workouts);
  const name = exercise?.name ?? history[0]?.exercise.name ?? "Exercise";
  const isPlanned = plan?.workouts.some((workout) => workout.weekday === weekday && workout.exercises.some(({ exerciseId }) => exerciseId === id));
  const workout = workouts.find((item) => item.id === workoutId && item.finishedAt === null);
  const logged = index === null ? undefined : workout?.exercises[index];
  const isLogged = logged?.exerciseId === id;

  const changePlan = async (message: string, next: NonNullable<typeof plan>) => {
    await saveWorkoutPlan(next);
    onUndoable(message, () => saveWorkoutPlan(plan));
  };

  return (
    <>
      <ScreenHeader title={name} detail={exercise && describeMuscles(exercise)} back="/workouts" />
      <main className="form exercise">
        {exercise && <HowTo exercise={exercise} />}
        {history.length > 0 && <History {...{ id, today, history }} />}
        {exercise && (
          <div className="exercise-actions">
            {isLogged && workout && index !== null && (
              <button
                type="button"
                className="secondary"
                onClick={async () => {
                  await changeWorkout(workout.id, (current) => ({ ...current, exercises: withoutExercise(current.exercises, index) }));
                  onUndoable(`Left out ${name}`, () =>
                    changeWorkout(workout.id, (current) => ({ ...current, exercises: current.exercises.toSpliced(index, 0, logged) })),
                  );
                  goBack(path("/workout", { id: workout.id }));
                }}
              >
                Leave out today
              </button>
            )}
            {plan && isPlanned && (
              <>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => replaceScreen(path("/exercises", { day: String(weekday), swap: id }))}
                >
                  Swap for another one
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={async () => {
                    await changePlan(`Removed ${name}`, removeFromPlan(plan, weekday!, id));
                    goBack(path("/planned-workout", { day: String(weekday) }));
                  }}
                >
                  Remove from this workout
                </button>
              </>
            )}
            {plan?.hidden.includes(id) && (
              <button
                type="button"
                className="secondary"
                onClick={() => changePlan(`${name} can be suggested again`, { ...plan, hidden: plan.hidden.filter((other) => other !== id) })}
              >
                Allow suggesting it again
              </button>
            )}
            {plan && !plan.hidden.includes(id) && (
              <button
                type="button"
                className="secondary danger"
                onClick={async () => {
                  await changePlan(`${name} won't be suggested`, hideExercise(plan, exercise, places));
                  if (isPlanned) goBack(path("/planned-workout", { day: String(weekday) }));
                }}
              >
                Never suggest this
              </button>
            )}
          </div>
        )}
      </main>
    </>
  );
}

const equipmentNames = new Map<string, string>(EQUIPMENT.flatMap(({ items }) => items.map(({ id, label }) => [id, label.toLowerCase()] as const)));

/** For example "Barbell, weight plates and flat bench, or smith machine". */
function describeNeeds({ needs }: ExerciseInfo): string {
  if (needs.some((set) => set.length === 0)) return "No equipment";
  const text = needs.map((set) => set.map((id) => equipmentNames.get(id) ?? id).join(" + ")).join(", or ");
  return text[0]!.toUpperCase() + text.slice(1);
}

function HowTo({ exercise }: { exercise: ExerciseInfo }) {
  const { steps, hardOn } = exercise;
  return (
    <section className="habit-card" aria-label="How to do it">
      <ol className="steps">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="muted">{describeNeeds(exercise)}</p>
      {hardOn && <p className="muted">Loads a lot: {hardOn.map((joint) => JOINTS[joint].toLowerCase()).join(", ")}</p>}
      <p>
        <ExternalLink href={videoUrl(exercise)}>Find a video on YouTube</ExternalLink>
      </p>
    </section>
  );
}

function History({ id, today, history }: { id: string; today: string; history: ReturnType<typeof historyOf> }) {
  const isHeld = findExercise(id)?.held;
  const best = history.flatMap(({ workout, exercise }) => {
    const set = bestOf(exercise);
    return set ? [{ day: workout.date, value: set.value, isWeighted: Boolean(set.kg) }] : [];
  });
  // Weights and bare repetitions can't share a chart. The newest time decides.
  const isWeighted = best[0]?.isWeighted ?? false;
  const points = best.filter((point) => point.isWeighted === isWeighted).reverse();
  const unit = isHeld ? "s" : "reps";
  return (
    <section aria-labelledby="times-heading">
      <div className="list-heading">
        <h2 id="times-heading">Your sets</h2>
      </div>
      {points.length > 0 && (
        <ExerciseChart
          {...{ points, today }}
          title={isWeighted ? "Most you could lift once, estimated from your best set" : isHeld ? "Longest hold" : "Most reps in a set"}
          format={(value) => (isWeighted ? `${Math.round(value).toLocaleString("en-GB")} kg` : `${value} ${unit}`)}
        />
      )}
      <ul className="food-list times" aria-label="Your sets">
        {history.slice(0, SHOWN_TIMES).map(({ workout, exercise }, item) => (
          <li key={`${workout.id} ${item}`} className="food-row">
            <span>{relativeDay(workout.date, today) ?? formatDay(workout.date)}</span>
            <span className="muted">{describeSets(exercise)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
