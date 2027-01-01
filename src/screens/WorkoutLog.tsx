import { useEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "../components/Icon.tsx";
import { Meter } from "../components/Meter.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { formatDay, relativeDay } from "../dates.ts";
import { parseDecimal } from "../numbers.ts";
import { goBack, openScreen, path } from "../router.ts";
import { changeWorkout, deleteWorkout, finishWorkout, restoreWorkout, saveWorkoutPlan, type WorkoutRecords } from "../storage/index.ts";
import type { LoggedExercise, LoggedSet, Place, Workout } from "../types.ts";
import { describeRange, describeRest, describeWorkout, formatCountdown, pairClass } from "../workouts/describe.ts";
import { swapInPlan } from "../workouts/edit.ts";
import { findExercise } from "../workouts/exercises.ts";
import {
  addSet,
  changeCount,
  changeKg,
  checkSet,
  countSetsDone,
  finished,
  kgLabel,
  needsKg,
  nextSet,
  removeSet,
  suggestFor,
  swapLogged,
  toLogged,
  type Position,
} from "../workouts/log.ts";
import { addedExercise } from "../workouts/plan.ts";
import { describeSets } from "../workouts/progress.ts";
import { prepareSound, signalEnd, useNow, useWakeLock } from "../workouts/session.ts";
import { PastCardio } from "./Cardio.tsx";

/** Reopening the app long after a rest doesn't make a sound. */
const LATE_SIGNAL_MS = 2000;
const MORE_REST_SECONDS = 30;

type Props = {
  id: string;
  today: string;
  records: WorkoutRecords;
  onUndoable: (message: string, undo: () => Promise<void>) => void;
};

/** A workout that's going on, or one from the past. */
export function WorkoutLog({ id, today, records, onUndoable }: Props) {
  const workout = records.workouts.find((item) => item.id === id);
  if (!workout) {
    return (
      <>
        <ScreenHeader title="Workout" back="/workouts" />
        <main>
          <p className="empty">This workout has been deleted.</p>
        </main>
      </>
    );
  }
  const remove = async () => {
    const changes = await deleteWorkout(workout);
    onUndoable(`Deleted ${workout.name}`, () => restoreWorkout(workout, changes));
    goBack("/workouts");
  };
  const { cardio } = workout;
  if (cardio) return <PastCardio workout={{ ...workout, cardio }} {...{ today, records }} onDelete={remove} />;
  const props = { workout, today, records, onDelete: remove };
  if (workout.finishedAt !== null) return <PastWorkout {...props} />;
  return (
    <ActiveWorkout
      {...props}
      onFinish={async () => {
        const changes = await finishWorkout(workout.id);
        onUndoable("Workout finished", () => restoreWorkout(workout, changes));
        window.scrollTo(0, 0);
      }}
    />
  );
}

type LogProps = { workout: Workout; today: string; records: WorkoutRecords; onDelete: () => Promise<void> };

function ActiveWorkout({ workout, records, onDelete, onFinish }: LogProps & { onFinish: () => Promise<void> }) {
  useWakeLock(true);
  const place = records.places.find(({ id }) => id === workout.placeId);
  const { done, of } = countSetsDone(workout);
  const next = nextSet(workout);
  return (
    <>
      <ScreenHeader
        title={workout.name}
        detail={[...(place ? [place.name] : []), `${done} of ${of} sets`].join(" · ")}
        back="/workouts"
      />
      <main className="form">
        {of > 0 && <Meter value={done} goal={of} />}
        {done === 0 && (
          <p className="muted">
            Warm up for about 5 minutes, then do 1 or 2 lighter sets of the first exercise. In every set, stop when you could do 1 to 3
            more.
          </p>
        )}
        <ExerciseCards {...{ workout, records, next }} isActive />
        <AddExerciseButton workout={workout} />
        {done > 0 && (
          <button type="button" className={next ? "secondary" : "primary"} onClick={onFinish}>
            Finish workout
          </button>
        )}
        <button type="button" className="secondary danger" onClick={onDelete}>
          Delete workout
        </button>
      </main>
      <RestBar {...{ workout, next, done }} onFinish={onFinish} />
    </>
  );
}

const AddExerciseButton = ({ workout }: { workout: Workout }) => (
  <button type="button" className="secondary" onClick={() => openScreen(path("/exercises", { workout: workout.id }))}>
    <Icon name="plus" />
    Add exercise
  </button>
);

function PastWorkout({ workout, today, records, onDelete }: LogProps) {
  const [editing, setEditing] = useState(false);
  const place = records.places.find(({ id }) => id === workout.placeId);
  const day = relativeDay(workout.date, today) ?? formatDay(workout.date);

  async function stopEditing() {
    // Sets that were unchecked are gone, as when finishing it.
    await changeWorkout(workout.id, (current) => ({ ...finished(current, new Date()), finishedAt: current.finishedAt }));
    setEditing(false);
  }

  return (
    <>
      <ScreenHeader title={workout.name} detail={[day, ...(place ? [place.name] : [])].join(" · ")} back="/workouts" />
      <main className="form">
        <p data-testid="workout-summary">
          <strong>{describeWorkout(workout)}</strong>
        </p>
        {editing ? (
          <>
            <ExerciseCards {...{ workout, records }} next={undefined} isActive={false} />
            <AddExerciseButton workout={workout} />
            <button type="button" className="primary" onClick={stopEditing}>
              Done
            </button>
          </>
        ) : (
          <>
            <ul className="food-list" aria-label="Exercises">
              {workout.exercises.map((exercise, index) => (
                <li key={index}>
                  <button
                    type="button"
                    className="food-row"
                    onClick={() => openScreen(path("/exercise", { id: exercise.exerciseId }))}
                  >
                    <span className="food-text">
                      <span className="food-name">{exercise.name}</span>
                      <span className="muted">{describeSets(exercise)}</span>
                    </span>
                    <span className="row-end">
                      <Icon name="forward" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="secondary" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button type="button" className="secondary danger" onClick={onDelete}>
              Delete workout
            </button>
          </>
        )}
      </main>
    </>
  );
}

type CardsProps = { workout: Workout; records: WorkoutRecords; next: Position | undefined; isActive: boolean };

function ExerciseCards({ workout, records, next, isActive }: CardsProps) {
  const place = records.places.find(({ id }) => id === workout.placeId);
  return workout.exercises.map((exercise, index) => (
    <ExerciseCard key={`${index} ${exercise.exerciseId}`} {...{ workout, records, place, exercise, index, next, isActive }} />
  ));
}

type CardProps = CardsProps & { place: Place | undefined; exercise: LoggedExercise; index: number };

function ExerciseCard({ workout, records, place, exercise, index, next, isActive }: CardProps) {
  const { plan, workouts } = records;
  const [error, setError] = useState<string | null>(null);
  const known = findExercise(exercise.exerciseId);
  const label = kgLabel(known, place, exercise.sets);
  const suggestion = isActive ? suggestFor(exercise, exercise.sets.length, place, workouts, plan) : undefined;
  const harder = suggestion?.harder ? findExercise(suggestion.harder) : undefined;
  const pair = pairClass(workout.exercises, index);
  const change = (edit: (current: Workout) => Workout) => changeWorkout(workout.id, edit);

  /** From now on, because this one has become too easy. */
  async function moveOn() {
    if (!harder) return;
    const answers = plan?.answers;
    if (plan && place && workout.plannedFor !== null) {
      await saveWorkoutPlan(swapInPlan(plan, workout.plannedFor, exercise.exerciseId, harder, place));
    }
    const planned = place && answers ? addedExercise(harder, place, answers) : { ...exercise, exerciseId: harder.id, range: harder.range ?? exercise.range };
    const sets = exercise.sets.length;
    await change((current) => swapLogged(current, index, toLogged({ ...planned, sets, restSeconds: exercise.restSeconds }, sets, place, workouts)));
  }

  return (
    <section className={["log-card", pair].filter(Boolean).join(" ")} aria-label={exercise.name}>
      <button
        type="button"
        className="log-title"
        aria-label={`About ${exercise.name}`}
        onClick={() => openScreen(path("/exercise", { id: exercise.exerciseId, ...(isActive && { workout: workout.id, index: String(index) }) }))}
      >
        <span className="food-name">{exercise.name}</span>
        <Icon name="forward" />
      </button>
      <p className="muted">
        {describeRange(exercise)}, rest {describeRest(exercise.restSeconds)}
        {pair === "pair-first" && `, then ${workout.exercises[index + 1]!.name}`}
      </p>
      {suggestion && <p>{suggestion.text}</p>}
      {harder && !exercise.sets.some(({ done }) => done) && (
        <button type="button" className="secondary" onClick={moveOn}>
          Change to {harder.name}
        </button>
      )}
      {exercise.sets.length > 0 && (
        <ol className={label ? "sets" : "sets no-kg"} aria-label={`Sets of ${exercise.name}`}>
          <li aria-hidden="true" className="muted">
            <span>Set</span>
            {label && <span>{label}</span>}
            <span>{known?.held ? "Seconds" : "Reps"}</span>
            <span />
          </li>
          {exercise.sets.map((set, item) => (
            <SetRow
              key={item}
              {...{ set, label }}
              number={item + 1}
              unit={known?.held ? "Seconds" : "Reps"}
              range={exercise.range}
              isNext={next?.exercise === index && next.set === item}
              onKg={(kg) => change((current) => changeKg(current, { exercise: index, set: item }, kg))}
              onCount={(count) => change((current) => changeCount(current, { exercise: index, set: item }, count))}
              onCheck={async (values) => {
                const at = { exercise: index, set: item };
                if (!values) return change((current) => checkSet(current, at, false, new Date()));
                if (values.kg === null && label && needsKg(known)) return setError("Enter the weight first.");
                if (!values.count) return setError(known?.held ? "Enter the seconds first." : "Enter the reps first.");
                setError(null);
                if (isActive) prepareSound();
                await change((current) => {
                  const saved = current.exercises[index]!.sets[item]!;
                  // What's on screen counts, even if it was typed a moment ago.
                  let edited = label && saved.kg !== values.kg ? changeKg(current, at, values.kg) : current;
                  if (saved.count !== values.count) edited = changeCount(edited, at, values.count);
                  return checkSet(edited, at, true, new Date());
                });
              }}
            />
          ))}
        </ol>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="card-actions">
        <button type="button" onClick={() => change((current) => addSet(current, index))}>
          Add set
        </button>
        {exercise.sets.some(({ done }) => !done) && (
          <button type="button" onClick={() => change((current) => removeSet(current, index))}>
            Remove set
          </button>
        )}
        {isActive && known && (
          <button type="button" onClick={() => openScreen(path("/exercises", { workout: workout.id, index: String(index) }))}>
            Swap
          </button>
        )}
      </div>
    </section>
  );
}

type SetRowProps = {
  number: number;
  set: LoggedSet;
  /** What the weight is for. `null` without a weight. */
  label: string | null;
  unit: string;
  range: [number, number];
  isNext: boolean;
  onKg: (kg: number | null) => void;
  onCount: (count: number | null) => void;
  /** With what's in the fields, or `null` to uncheck it. */
  onCheck: (values: { kg: number | null; count: number | null } | null) => void;
};

function SetRow({ number, set, label, unit, range, isNext, onKg, onCount, onCheck }: SetRowProps) {
  const [kgInput, countInput] = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const read = (input: RefObject<HTMLInputElement | null>) => parseDecimal(input.current?.value ?? "");

  function check() {
    if (set.done) return onCheck(null);
    const values = { kg: label ? read(kgInput) : null, count: read(countInput) };
    if (label && values.kg === null) kgInput.current?.focus();
    else if (!values.count) countInput.current?.focus();
    onCheck(values);
  }

  return (
    <li className={isNext ? "next" : undefined}>
      <span className="set-number">{number}</span>
      {label && <SetField ref={kgInput} label={`${label}, set ${number}`} value={set.kg} onChange={onKg} />}
      <SetField ref={countInput} label={`${unit}, set ${number}`} value={set.count} placeholder={`${range[0]}–${range[1]}`} whole onChange={onCount} />
      <button type="button" className="set-check" role="checkbox" aria-checked={set.done} aria-label={`Set ${number} done`} onClick={check}>
        <span className="check-mark">{set.done && <Icon name="check" />}</span>
      </button>
    </li>
  );
}

type SetFieldProps = {
  ref: RefObject<HTMLInputElement | null>;
  label: string;
  value: number | null;
  placeholder?: string;
  whole?: boolean;
  onChange: (value: number | null) => void;
};

/** Saved while typing. */
function SetField({ ref, label, value, placeholder, whole = false, onChange }: SetFieldProps) {
  const saved = value === null ? "" : String(value);
  const [text, setText] = useState(saved);
  const isValid = (typed: string) => typed.trim() === "" || parseDecimal(typed) !== null;

  // Shows a value that came from another set, but never overwrites what's being typed.
  useEffect(() => {
    if (document.activeElement !== ref.current) setText(saved);
  }, [saved, ref]);

  return (
    <input
      ref={ref}
      type="text"
      inputMode={whole ? "numeric" : "decimal"}
      autoComplete="off"
      aria-label={label}
      aria-invalid={!isValid(text)}
      placeholder={placeholder}
      value={text}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={() => isValid(text) || setText(saved)}
      onChange={(event) => {
        const typed = event.currentTarget.value;
        setText(typed);
        if (isValid(typed)) onChange(parseDecimal(typed));
      }}
    />
  );
}

type RestBarProps = { workout: Workout; next: Position | undefined; done: number; onFinish: () => void };

/** What comes next, and the rest before it. */
function RestBar({ workout, next, done, onFinish }: RestBarProps) {
  const end = workout.restUntil ? Date.parse(workout.restUntil) : 0;
  const now = useNow(end > 0);
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  const isResting = left > 0;
  const wasResting = useRef(false);
  useEffect(() => {
    if (wasResting.current && !isResting && end > 0 && Date.now() - end < LATE_SIGNAL_MS) signalEnd();
    wasResting.current = isResting;
  }, [isResting, end]);

  if (!next) {
    if (done === 0) return null;
    return (
      <div className="action-bar">
        <span>
          <strong>All sets done</strong>
        </span>
        <button type="button" className="primary" onClick={onFinish}>
          Finish
        </button>
      </div>
    );
  }
  const exercise = workout.exercises[next.exercise]!;
  const setRest = (until: number | null) =>
    changeWorkout(workout.id, ({ restUntil: _, ...current }) => (until === null ? current : { ...current, restUntil: new Date(until).toISOString() }));
  return (
    <div className="action-bar">
      <span className="next-set">
        {isResting && (
          <strong className="countdown" role="timer" aria-label="Rest left">
            {formatCountdown(left)}
          </strong>
        )}
        {end > 0 && !isResting && <strong>Rest is over</strong>}
        <span>
          Next: {exercise.name}, set {next.set + 1}
        </span>
      </span>
      {isResting && (
        <>
          <button type="button" className="secondary" aria-label={`${MORE_REST_SECONDS} seconds more rest`} onClick={() => setRest(end + MORE_REST_SECONDS * 1000)}>
            +{MORE_REST_SECONDS} s
          </button>
          <button type="button" className="secondary" onClick={() => setRest(null)}>
            Skip
          </button>
        </>
      )}
    </div>
  );
}
