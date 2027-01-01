import { useState } from "react";
import { Icon } from "../components/Icon.tsx";
import { Meter } from "../components/Meter.tsx";
import { MuscleList } from "../components/MuscleList.tsx";
import { TabBar } from "../components/TabBar.tsx";
import { formatDay, relativeDay } from "../dates.ts";
import { dayName } from "../habits/habits.ts";
import { openScreen, path } from "../router.ts";
import { dismissTrainingNote, useTrainingNoteDismissed, type WorkoutRecords } from "../storage/index.ts";
import type { GoalPlan, Habit, Place, PlannedWorkout, Workout, WorkoutPlan } from "../types.ts";
import { activityName } from "../workouts/cardio.ts";
import { describeCardio, describeState, describeWorkout } from "../workouts/describe.ts";
import { isPossible } from "../workouts/edit.ts";
import { countSetsDone } from "../workouts/log.ts";
import { countSets, estimateMinutes, setsOn } from "../workouts/plan.ts";
import { setsInWeek, weekOf, type WeekItem } from "../workouts/week.ts";

const PAST_AT_FIRST = 10;

type Props = {
  today: string;
  /** `undefined` while loading. */
  records: WorkoutRecords | undefined;
  habits: Habit[] | undefined;
  goalPlan: GoalPlan | null | undefined;
};

export function Workouts({ today, records, habits, goalPlan }: Props) {
  return (
    <>
      <header className="screen-header">
        <h1>Workouts</h1>
      </header>
      <main className="workouts">{records && <Content {...{ today, habits, goalPlan }} records={records} />}</main>
      <TabBar current="workouts" adds="workout" />
    </>
  );
}

function Content({ today, records, habits, goalPlan }: Props & { records: WorkoutRecords }) {
  const { places, plan, workouts } = records;
  const active = workouts.find(({ finishedAt }) => finishedAt === null);
  return (
    <>
      {active && <ActiveCard workout={active} today={today} />}
      {plan ? (
        <>
          <Week {...{ today, places, plan, workouts }} />
          <TrainingNote goalPlan={goalPlan} plan={plan} />
          <div className="food-list">
            <LinkRow label="Your plan" detail="Days, places, equipment, focus and cardio" to={path("/workout-plan", { step: "plan" })} />
            {habits && !habits.some(({ follows }) => follows === "workouts") && (
              <LinkRow
                label="Add to Habits"
                detail="With reminders, and checked off when you finish"
                to={path("/habit-form", { follows: "workouts" })}
              />
            )}
            <LinkRow label="All exercises" to={path("/exercises")} />
          </div>
        </>
      ) : (
        <>
          <section className="card">
            <p>
              <strong>Get a workout plan that fits you.</strong> It follows your goal, your days and time, and the equipment you have.
              It's based on exercise studies.
            </p>
            <button type="button" className="primary" onClick={() => openScreen(path("/workout-plan", { step: "goal" }))}>
              Set up a plan
            </button>
            <p className="muted">Without a plan, tap + to log a workout of your own.</p>
          </section>
          <div className="food-list">
            <LinkRow label="All exercises" to={path("/exercises")} />
          </div>
        </>
      )}
      <Past workouts={workouts.filter(({ finishedAt }) => finishedAt !== null)} {...{ places, today }} />
    </>
  );
}

function LinkRow({ label, detail, to }: { label: string; detail?: string; to: string }) {
  return (
    <button type="button" className="food-row" onClick={() => openScreen(to)}>
      <span className="food-text">
        <span>{label}</span>
        {detail && <span className="muted">{detail}</span>}
      </span>
      <span className="row-end">
        <Icon name="forward" />
      </span>
    </button>
  );
}

function ActiveCard({ workout, today }: { workout: Workout; today: string }) {
  const { done, of } = countSetsDone(workout);
  return (
    <section className="card" aria-label="Workout going on">
      <p>
        <strong>{workout.name}</strong> is going on
        {workout.date !== today && ` since ${formatDay(workout.date)}`}, {done} of {of} sets done.
      </p>
      <button type="button" className="primary" onClick={() => openScreen(path("/workout", { id: workout.id }))}>
        Continue
      </button>
    </section>
  );
}

type WeekProps = { today: string; places: Place[]; plan: WorkoutPlan; workouts: Workout[] };

function Week({ today, places, plan, workouts }: WeekProps) {
  const items = weekOf(plan, workouts, today);
  const planned = countSets(
    plan.workouts.flatMap(({ exercises }) => exercises.map((exercise) => ({ ...exercise, sets: setsOn(exercise, plan, today) }))),
  );
  const done = items.filter(({ state }) => state === "done").length;
  return (
    <>
      <section aria-labelledby="week-heading">
        <div className="week-heading">
          <h2 id="week-heading">This week</h2>
          <span className="muted" data-testid="week-done">
            {done} of {items.length} done
          </span>
        </div>
        <Meter value={done} goal={items.length} />
        {!isPossible(plan, places) && (
          <p className="note">Your equipment has changed, and some planned exercises need what's gone. Open "Your plan" to get a new one.</p>
        )}
        <ul className="food-list" aria-label="This week">
          {items.map((item) => (
            <WeekRow key={`${item.weekday} ${item.cardio ? "cardio" : "weights"}`} {...{ item, places, plan, today }} />
          ))}
        </ul>
        <p className="muted note">You can do them on other days too.</p>
      </section>
      {plan.workouts.length > 0 && (
        <details className="habit-card">
          <summary>Sets this week</summary>
          <MuscleList label="Sets this week" sets={setsInWeek(workouts, today)} goals={planned} />
        </details>
      )}
    </>
  );
}

function WeekRow({ item, places, plan, today }: { item: WeekItem; places: Place[]; plan: WorkoutPlan; today: string }) {
  const { weekday, state, workout } = item;
  const { name, detail } = item.cardio
    ? { name: activityName(item.cardio.activity), detail: describeCardio(item.cardio) }
    : { name: item.planned.name, detail: describePlanned(item.planned, { places, plan, today }) };
  const to = workout ? path("/workout", { id: workout.id }) : path(item.cardio ? "/cardio" : "/planned-workout", { day: String(weekday) });
  return (
    <li>
      <button type="button" className="food-row" onClick={() => openScreen(to)}>
        <span className="week-day">{dayName(weekday)}</span>
        <span className="food-text">
          <span className="food-name">{name}</span>
          <span className="muted">{detail}</span>
        </span>
        <span className={state === "today" ? "row-end today" : "row-end"}>
          {describeState(item)}
          <Icon name={state === "done" ? "check" : "forward"} />
        </span>
      </button>
    </li>
  );
}

function describePlanned({ placeId, exercises }: PlannedWorkout, { places, plan, today }: Omit<WeekProps, "workouts">): string {
  const place = places.length > 1 && places.find(({ id }) => id === placeId)?.name;
  const minutes = estimateMinutes(exercises.map((exercise) => ({ ...exercise, sets: setsOn(exercise, plan, today) })));
  return [...(place ? [place] : []), `about ${minutes} min`].join(" · ");
}

/** Food goals made without strength training have less protein than it needs. */
function TrainingNote({ goalPlan, plan }: { goalPlan: GoalPlan | null | undefined; plan: WorkoutPlan }) {
  const dismissed = useTrainingNoteDismissed();
  if (!goalPlan || goalPlan.strengthTraining || plan.workouts.length === 0 || dismissed !== false) return null;
  return (
    <aside className="card" aria-label="Food goals">
      <p>
        <strong>Your food goals were calculated without strength training.</strong> With it, you need more protein.
      </p>
      <div className="button-row">
        <button type="button" className="secondary" onClick={() => void dismissTrainingNote()}>
          Not now
        </button>
        <button type="button" className="primary" onClick={() => openScreen(path("/goal-plan", { training: "yes" }))}>
          Recalculate
        </button>
      </div>
    </aside>
  );
}

function Past({ workouts, places, today }: { workouts: Workout[]; places: Place[]; today: string }) {
  const [showAll, setShowAll] = useState(false);
  if (workouts.length === 0) return null;
  const shown = showAll ? workouts : workouts.slice(0, PAST_AT_FIRST);
  return (
    <section aria-labelledby="past-heading">
      <div className="list-heading">
        <h2 id="past-heading">Past workouts</h2>
      </div>
      <ul className="food-list" aria-label="Past workouts">
        {shown.map((workout) => (
          <li key={workout.id}>
            <button type="button" className="food-row" onClick={() => openScreen(path("/workout", { id: workout.id }))}>
              <span className="food-text">
                <span className="food-name">{workout.name}</span>
                <span className="muted">
                  {[describeWorkout(workout), ...places.filter(({ id }) => places.length > 1 && id === workout.placeId).map(({ name }) => name)].join(" · ")}
                </span>
              </span>
              <span className="row-end">{relativeDay(workout.date, today) ?? formatDay(workout.date)}</span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length < workouts.length && (
        <div className="add-actions">
          <button type="button" className="secondary" onClick={() => setShowAll(true)}>
            Show all {workouts.length}
          </button>
        </div>
      )}
    </section>
  );
}
