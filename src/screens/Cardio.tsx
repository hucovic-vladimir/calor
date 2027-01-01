import { useState, type ReactNode } from "react";
import { describeFeel, ZoneField } from "../components/CardioStep.tsx";
import { NumberField, SelectField } from "../components/Field.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { formatDay, relativeDay } from "../dates.ts";
import { dayName } from "../habits/habits.ts";
import { closeToTab } from "../router.ts";
import { changeWorkout, saveFinishedWorkout, saveWorkoutPlan, undoFinishedWorkout, type WorkoutRecords } from "../storage/index.ts";
import type { CardioKind, LoggedCardio, PlanAnswers, Workout, Zone } from "../types.ts";
import { activityName, COOL_DOWN_MINUTES, sortActivities, WARM_UP_MINUTES, weeklyMinutes } from "../workouts/cardio.ts";
import { describeCardio, describeZone } from "../workouts/describe.ts";
import { daysToLog, toWorkout } from "../workouts/log.ts";
import { moreCardio } from "../workouts/week.ts";

const MAX_MINUTES = 1440;

type Props = {
  /** The day it's planned for, or `null` for something else. */
  weekday: number | null;
  today: string;
  records: WorkoutRecords;
  onUndoable: (message: string, undo: () => Promise<void>) => void;
};

/** What to do and how hard, and logging it afterwards. */
export function Cardio({ weekday, today, records, onUndoable }: Props) {
  const { plan } = records;
  const kind = weekday === null ? undefined : plan?.answers.cardio.find(({ weekdays }) => weekdays.includes(weekday));
  const days = daysToLog(weekday !== null, today);
  const [day, setDay] = useState(today);
  if (weekday !== null && !kind) {
    return (
      <>
        <ScreenHeader title="Cardio" back="/workouts" />
        <main>
          <p className="empty">This isn't in your plan any more.</p>
        </main>
      </>
    );
  }
  const withWeights = plan?.workouts.some((workout) => workout.weekday === weekday);

  async function save(cardio: LoggedCardio) {
    const workout = toWorkout(cardio, weekday, days.includes(day) ? day : today, new Date());
    const changes = await saveFinishedWorkout(workout);
    onUndoable(`${workout.name} saved`, () => undoFinishedWorkout(workout, changes));
    closeToTab("/workouts");
  }

  return (
    <>
      <ScreenHeader
        title={kind ? activityName(kind.activity) : "Log cardio"}
        detail={kind ? `${dayName(weekday!)} · ${describeCardio(kind)}` : null}
        back="/workouts"
      />
      <main className="form plan-form">
        {kind && <HowTo kind={kind} answers={plan!.answers} isAfterWeights={withWeights ?? false} />}
        {kind && <MoreMinutes {...{ records, today, onUndoable }} />}
        <CardioForm
          key={kind?.minutes}
          start={kind ?? { activity: sortActivities({ places: records.places, easyOn: [] })[0]!.id, zone: 2, minutes: 30, intervals: null }}
          isPlanned={kind !== undefined}
          answers={plan?.answers}
          records={records}
          button={kind ? "Mark as done" : "Save"}
          onSave={save}
        >
          {days.length > 1 && (
            <SelectField
              label="Day"
              options={days.map((value) => ({ value, label: relativeDay(value, today) ?? formatDay(value) }))}
              value={days.includes(day) ? day : today}
              onChange={setDay}
            />
          )}
        </CardioForm>
      </main>
    </>
  );
}

function HowTo({ kind, answers, isAfterWeights }: { kind: CardioKind; answers: PlanAnswers; isAfterWeights: boolean }) {
  const { zone, intervals } = kind;
  return (
    <section className="card" aria-labelledby="how-heading">
      <h2 id="how-heading">{describeZone(zone)}</h2>
      <p>{describeFeel(zone, answers)}</p>
      {intervals && (
        <ol className="steps">
          <li>Warm up for {WARM_UP_MINUTES} minutes at an easy pace.</li>
          <li>
            {intervals.count} times: {intervals.workMinutes} min hard, then {intervals.restMinutes} min easy. Start at a pace you can keep
            up for all of them.
          </li>
          <li>Cool down for {COOL_DOWN_MINUTES} minutes.</li>
        </ol>
      )}
      {isAfterWeights && <p className="muted">There are weights on this day too. Do them first, because cardio can tire you.</p>}
    </section>
  );
}

function MoreMinutes({ records, today, onUndoable }: Pick<Props, "records" | "today" | "onUndoable">) {
  const { plan, workouts } = records;
  const more = plan && moreCardio(plan, workouts, today);
  if (!more) return null;
  return (
    <aside className="card" aria-label="A bit more">
      <p>
        <strong>You did all your cardio last week.</strong> Add 5 minutes to each? That makes {weeklyMinutes(more)} minutes a week. From
        about 150, studies see clearly more effect on weight.
      </p>
      <button
        type="button"
        className="secondary"
        onClick={async () => {
          await saveWorkoutPlan({ ...plan, answers: { ...plan.answers, cardio: more } });
          onUndoable("Cardio is 5 minutes longer", () => saveWorkoutPlan(plan));
        }}
      >
        Add 5 minutes
      </button>
    </aside>
  );
}

type FormProps = {
  start: LoggedCardio;
  isPlanned?: boolean;
  /** For the heart rate. `undefined` without a plan. */
  answers: PlanAnswers | undefined;
  records: WorkoutRecords;
  button: string;
  onSave: (cardio: LoggedCardio) => Promise<void>;
  children?: ReactNode;
};

function CardioForm({ start, isPlanned = false, answers, records, button, onSave, children }: FormProps) {
  const [activity, setActivity] = useState(start.activity);
  const [zone, setZone] = useState<Zone>(start.zone);
  const [minutes, setMinutes] = useState(String(start.minutes));
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function submit() {
    const count = /^\d+$/.test(minutes.trim()) ? Number(minutes) : 0;
    if (count < 1 || count > MAX_MINUTES) return setError("Enter whole minutes.");
    try {
      await onSave({ activity, zone, minutes: count, intervals: zone === start.zone ? start.intervals : null });
    } catch {
      setFailed(true);
    }
  }

  const what = (
    <>
      <SelectField
        label="Activity"
        options={sortActivities({ places: records.places, easyOn: answers?.easyOn ?? [] }).map(({ id, label }) => ({ value: id, label }))}
        value={activity}
        onChange={setActivity}
      />
      <div>
        <ZoneField zone={zone} onChange={setZone} />
        <p className="muted">{describeFeel(zone, answers ?? {})}</p>
      </div>
    </>
  );
  return (
    <>
      {!isPlanned && what}
      <div className="field-grid">
        <NumberField
          label="Minutes"
          inputMode="numeric"
          value={minutes}
          error={error}
          onValueChange={(text) => {
            setMinutes(text);
            setError(null);
          }}
        />
        {children}
      </div>
      {isPlanned && (
        <details className="habit-card">
          <summary>Did something else?</summary>
          <div className="form plan-form">{what}</div>
        </details>
      )}
      {failed && (
        <p className="error" role="alert">
          This couldn't be saved on your device. Try again.
        </p>
      )}
      <button type="button" className="primary" onClick={submit}>
        {button}
      </button>
    </>
  );
}

type PastProps = { workout: Workout & { cardio: LoggedCardio }; today: string; records: WorkoutRecords; onDelete: () => Promise<void> };

/** Cardio that is done. */
export function PastCardio({ workout, today, records, onDelete }: PastProps) {
  const [editing, setEditing] = useState(false);
  const { cardio, date } = workout;
  return (
    <>
      <ScreenHeader title={workout.name} detail={relativeDay(date, today) ?? formatDay(date)} back="/workouts" />
      <main className="form plan-form">
        {editing ? (
          <CardioForm
            start={cardio}
            answers={records.plan?.answers}
            records={records}
            button="Save"
            onSave={async (next) => {
              await changeWorkout(workout.id, (current) => ({ ...current, name: activityName(next.activity), cardio: next }));
              setEditing(false);
            }}
          />
        ) : (
          <>
            <p data-testid="workout-summary">
              <strong>{describeCardio(cardio)}</strong>
            </p>
            <button type="button" className="secondary" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button
              type="button"
              className="secondary danger"
              onClick={onDelete}
            >
              Delete workout
            </button>
          </>
        )}
      </main>
    </>
  );
}
