import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CardioStep } from "../components/CardioStep.tsx";
import { CheckGroup } from "../components/CheckGroup.tsx";
import { Choice } from "../components/Choice.tsx";
import { SelectField } from "../components/Field.tsx";
import { Icon } from "../components/Icon.tsx";
import { MuscleList } from "../components/MuscleList.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { WeekdayPicker } from "../components/WeekdayPicker.tsx";
import { WorkoutSources } from "../components/WorkoutSources.tsx";
import { dayName } from "../habits/habits.ts";
import { closeToTab, goBack, openScreen, path, replaceScreen } from "../router.ts";
import { deletePlace, saveWorkoutPlan, type WorkoutRecords } from "../storage/index.ts";
import type { GoalPlan, Place, PlanAnswers, WorkoutPlan as Plan } from "../types.ts";
import { activityName, suggestCardio } from "../workouts/cardio.ts";
import { describeCardio, describeGaps, describeTarget, listDays, pairClass } from "../workouts/describe.ts";
import { isPossible } from "../workouts/edit.ts";
import {
  isSame,
  isSameStrength,
  MINUTES,
  missingStep,
  readAge,
  readMaxHeartRate,
  startDraft,
  STEPS,
  toAnswers,
  toPlan,
  usesPairs,
  type Draft,
  type Step,
} from "../workouts/draft.ts";
import { JOINTS, type Joint } from "../workouts/exercise.ts";
import { findExercise } from "../workouts/exercises.ts";
import {
  countSets,
  estimateMinutes,
  findGaps,
  FOCUS_AREAS,
  GOAL_LABELS,
  MAX_DAYS,
  MAX_FOCUS,
  planWorkouts,
  weeklyTargets,
  type FocusArea,
} from "../workouts/plan.ts";
import { PlaceEditor } from "./PlaceEditor.tsx";

const GOALS: { value: PlanAnswers["goal"]; label: string; detail: string }[] = [
  { value: "lose", label: GOAL_LABELS.lose, detail: "Keep your muscles while you eat less" },
  { value: "gain", label: GOAL_LABELS.gain, detail: "The most weekly sets, for bigger muscles" },
  { value: "recomposition", label: GOAL_LABELS.recomposition, detail: "More muscle and less fat at about the same weight" },
  { value: "strength", label: GOAL_LABELS.strength, detail: "Heavy main lifts with few reps and long rests" },
  { value: "fit", label: GOAL_LABELS.fit, detail: "A balanced plan with fewer sets" },
];

const EXPERIENCE: { value: PlanAnswers["experience"]; label: string; detail: string }[] = [
  { value: "new", label: "New, or after a long break", detail: "Simple exercises, and 2 sets of each for the first 2 weeks" },
  { value: "some", label: "Up to 2 years", detail: "You know the common exercises" },
  { value: "long", label: "Over 2 years", detail: "A few more weekly sets" },
];

const TITLES: Record<Step, string> = {
  goal: "Your goal",
  experience: "Your experience",
  days: "Days and time",
  places: "Where you train",
  focus: "Focus",
  cardio: "Cardio",
  plan: "Your plan",
};

type Props = {
  today: string;
  step: string | null;
  /** In the place step: the place to edit, or "new". */
  placeId: string | null;
  /** Opened from the finished plan, to change only this. */
  isEdit: boolean;
  records: WorkoutRecords;
  goalPlan: GoalPlan | null;
  onUndoable: (message: string, undo: () => Promise<void>) => void;
};

/** Asks what the plan is for, step by step, and shows the plan. Stays in place between the steps, so it keeps the answers. */
export function WorkoutPlan({ today, step: wanted, placeId, isEdit, records, goalPlan, onUndoable }: Props) {
  const { plan: saved } = records;
  // The first place counts as soon as it's saved, before it comes back from the database.
  const [added, setAdded] = useState<Place[]>([]);
  const places = records.places.length > 0 ? records.places : added;
  const [draft, setDraft] = useState(() => startDraft(saved, goalPlan));
  const [error, setError] = useState<string | null>(null);
  const missing = missingStep(draft, places);
  const known = STEPS.find((item) => item === wanted) ?? (saved ? "plan" : "goal");
  // After a reload, the answers are gone.
  const step = STEPS.indexOf(known) > STEPS.indexOf(missing) ? missing : known;
  useEffect(() => {
    if (step !== known) replaceScreen(path("/workout-plan", { step }));
  }, [step, known]);
  useEffect(() => setError(null), [step]);

  const change = (next: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setError(null);
  };

  function next() {
    if (step === "goal" && !draft.goal) return setError("Choose a goal.");
    if (step === "experience" && !draft.experience) return setError("Choose one.");
    if (step === "days" && draft.days.length === 0 && draft.cardio.length === 0) return setError("Choose at least one day.");
    const isCardioWrong = draft.cardio.some(({ weekdays }) => weekdays.length === 0) || readAge(draft) === null || readMaxHeartRate(draft) === null;
    if (step === "cardio" && draft.cardio.length > 0 && isCardioWrong) return setError("cardio");
    if (isEdit) return goBack(path("/workout-plan", { step: "plan" }));
    // Without strength training, there is nothing to ask about places and areas.
    const following = step === "days" && draft.days.length === 0 ? "cardio" : STEPS[STEPS.indexOf(step) + 1]!;
    openScreen(path("/workout-plan", { step: following }));
  }

  function onlyCardio() {
    const { goal, experience, easyOn, cardio } = draft;
    const suggested = suggestCardio({ goal: goal!, experience: experience!, easyOn, strengthDays: [], places });
    change({ days: [], cardio: cardio.length > 0 ? cardio : suggested });
    openScreen(path("/workout-plan", { step: "cardio" }));
  }

  if (step === "places" && (placeId !== null || places.length === 0)) {
    const place = places.find(({ id }) => id === placeId);
    const usedOn = saved?.answers.days.filter((day) => day.placeId === placeId).map(({ weekday }) => weekday) ?? [];
    return (
      <>
        <ScreenHeader
          title={place ? place.name : places.length === 0 ? TITLES.places : "New place"}
          detail={places.length === 0 ? stepText(step) : null}
          back={path("/workout-plan", { step: "places" })}
        />
        <main>
          <PlaceEditor
            key={placeId}
            place={place}
            otherNames={places.filter((other) => other !== place).map(({ name }) => name)}
            onSaved={(place) => {
              if (placeId !== null) return goBack(path("/workout-plan", { step: "places" }));
              setAdded([place]);
              next();
            }}
            keepReason={usedOn.length > 0 ? `Your plan uses this place on ${listDays(usedOn)}. To delete it, first save a plan without it.` : null}
            {...(place && places.length > 1 && {
              onDelete: async () => {
                await deletePlace(place.id);
                goBack(path("/workout-plan", { step: "places" }));
              },
            })}
          />
        </main>
      </>
    );
  }

  const content: Record<Step, () => ReactNode> = {
    goal: () => (
      <>
        {!isEdit && (
          <p className="muted">
            For adults. Ask a doctor first if you're pregnant, if you have heart, kidney or metabolic disease such as diabetes, or if
            you get chest pain or feel dizzy when you move.
          </p>
        )}
        <Choice label="What do you want most?" options={GOALS} value={draft.goal} error={error ?? undefined} onChange={(goal) => change({ goal })} />
      </>
    ),
    experience: () => (
      <Choice
        label="How long have you done strength training?"
        options={EXPERIENCE}
        value={draft.experience}
        error={error ?? undefined}
        onChange={(experience) => change({ experience })}
      />
    ),
    days: () => <DaysStep {...{ draft, change, error }} {...(!isEdit && { onOnlyCardio: onlyCardio })} />,
    places: () => <PlacesStep {...{ draft, change, places }} />,
    focus: () => <FocusStep {...{ draft, change }} />,
    cardio: () => <CardioStep {...{ draft, places, change }} showErrors={error !== null} />,
    plan: () => <PlanStep {...{ today, draft, places, saved, onUndoable }} />,
  };

  return (
    <>
      <ScreenHeader
        title={TITLES[step]}
        detail={isEdit || (step === "plan" && saved) ? null : stepText(step)}
        back={step === "plan" || !isEdit ? "/workouts" : path("/workout-plan", { step: "plan" })}
      />
      <main className="form plan-form">
        {content[step]()}
        {step !== "plan" && (
          <button type="button" className="primary" onClick={next}>
            {isEdit ? "Done" : "Next"}
          </button>
        )}
      </main>
    </>
  );
}

const stepText = (step: Step): string => `Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`;

type StepProps = { draft: Draft; change: (next: Partial<Draft>) => void };

function DaysStep({ draft, change, error, onOnlyCardio }: StepProps & { error: string | null; onOnlyCardio?: () => void }) {
  const { days, minutes } = draft;
  const keepPlace = (weekday: number) => days.find((day) => day.weekday === weekday) ?? { weekday, placeId: null };
  return (
    <>
      <div>
        <WeekdayPicker
          label="Strength training on"
          weekdays={days.map(({ weekday }) => weekday)}
          max={MAX_DAYS}
          error={error}
          onChange={(weekdays) => change({ days: weekdays.map(keepPlace) })}
        />
        <p className="muted note">2 or 3 days are enough for good results. Up to {MAX_DAYS}, so that there's a day off.</p>
        {onOnlyCardio && days.length === 0 && (
          <button type="button" className="secondary note" onClick={onOnlyCardio}>
            Only cardio, no weights
          </button>
        )}
      </div>
      <Choice
        label="Time for one workout"
        hint="With warming up and resting."
        columns
        options={MINUTES.map((value) => ({ value, label: `${value} min` }))}
        value={minutes}
        onChange={(value) => change({ minutes: value })}
      />
      <Choice
        label="Save time with pairs?"
        hint="You switch between two exercises for different muscles, so one rests while the other works."
        columns
        options={[
          { value: true, label: "Yes" },
          { value: false, label: "No" },
        ]}
        value={usesPairs(draft)}
        onChange={(pairs) => change({ pairs })}
      />
    </>
  );
}

function PlacesStep({ draft, change, places }: StepProps & { places: Place[] }) {
  const open = (place: string) => openScreen(path("/workout-plan", { step: "places", place }));
  return (
    <>
      <section>
        <ul className="food-list" aria-label="Places">
          {places.map((place) => (
            <li key={place.id}>
              <button type="button" className="food-row" onClick={() => open(place.id)}>
                <span className="food-text">
                  <span className="food-name">{place.name}</span>
                  <span className="muted">{describePlace(place)}</span>
                </span>
                <span className="row-end">
                  <Icon name="forward" />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="add-actions">
          <button type="button" className="secondary" onClick={() => open("new")}>
            Add another place
          </button>
        </div>
      </section>
      {places.length > 1 && draft.days.length > 0 && (
        <fieldset>
          <legend>Where you train on each day</legend>
          <div className="field-grid reminder-fields">
            {draft.days.map((day) => (
              <SelectField
                key={day.weekday}
                label={dayName(day.weekday)}
                options={places.map(({ id, name }) => ({ value: id as string, label: name }))}
                value={(places.find(({ id }) => id === day.placeId) ?? places[0]!).id}
                onChange={(placeId) => change({ days: draft.days.map((other) => (other === day ? { ...day, placeId } : other)) })}
              />
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

function describePlace({ equipment, dumbbells }: Place): string {
  const items = `${equipment.length} ${equipment.length === 1 ? "item" : "items"}`;
  const [first, last] = [dumbbells[0], dumbbells.at(-1)];
  if (!equipment.includes("dumbbells") || first === undefined) return items;
  return `${items}, dumbbells ${first === last ? first : `${first} to ${last}`} kg`;
}

function FocusStep({ draft, change }: StepProps) {
  return (
    <>
      <CheckGroup
        label="Train some areas more? (optional)"
        hint={`They get half as many sets again, and come first when time is short. Up to ${MAX_FOCUS}.`}
        columns
        max={MAX_FOCUS}
        options={Object.entries(FOCUS_AREAS).map(([value, { label }]) => ({ value, label }))}
        values={draft.focus}
        onChange={(focus) => change({ focus })}
      />
      <CheckGroup
        label="Go easy on something? (optional)"
        hint="Leaves out exercises that load it a lot. This doesn't replace advice from a doctor or physiotherapist."
        columns
        options={Object.entries(JOINTS).map(([value, label]) => ({ value: value as Joint, label }))}
        values={draft.easyOn as Joint[]}
        onChange={(easyOn) => change({ easyOn })}
      />
    </>
  );
}

type PlanStepProps = { today: string; draft: Draft; places: Place[]; saved: Plan | null; onUndoable: Props["onUndoable"] };

function PlanStep({ today, draft, places, saved, onUndoable }: PlanStepProps) {
  const [failed, setFailed] = useState(false);
  const answers = useMemo(() => toAnswers(draft, places)!, [draft, places]);
  // A change of cardio alone keeps the workouts, with any exercises that were swapped.
  const keepsWorkouts = saved !== null && isSameStrength(answers, saved.answers) && isPossible(saved, places);
  const isCurrent = keepsWorkouts && isSame(answers, saved.answers);
  const hidden = saved?.hidden;
  const workouts = useMemo(
    () => (keepsWorkouts ? saved!.workouts : planWorkouts(answers, places, hidden)),
    [keepsWorkouts, saved, answers, places, hidden],
  );
  const sets = countSets(workouts.flatMap(({ exercises }) => exercises));
  const gaps = describeGaps(findGaps(workouts, answers, places, hidden));

  async function save() {
    try {
      await saveWorkoutPlan(toPlan(saved, answers, workouts, today));
      if (saved) onUndoable("Plan changed", () => saveWorkoutPlan(saved));
      closeToTab("/workouts");
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      {saved && !isCurrent && (
        <p className="card" role="status">
          {keepsWorkouts
            ? "This changes only your cardio. The other workouts stay as they are."
            : "This is a new plan. It replaces the one you have, with any exercises you swapped. Past workouts stay as they are."}
        </p>
      )}
      <ul className="food-list" aria-label="Your answers">
        {answerRows(answers, places).map(([step, label, value]) => (
          <li key={step}>
            <button type="button" className="food-row" onClick={() => openScreen(path("/workout-plan", { step, edit: "1" }))}>
              <span className="food-text">
                <span>{label}</span>
                <span className="muted">{value}</span>
              </span>
              <span className="row-end">
                <Icon name="forward" />
              </span>
            </button>
          </li>
        ))}
      </ul>

      {workouts.map((workout) => (
        <section key={workout.weekday} className="habit-card" aria-label={`${dayName(workout.weekday)}, ${workout.name}`}>
          <h2>{workout.name}</h2>
          <p className="muted">
            {[
              dayName(workout.weekday),
              ...(places.length > 1 ? [places.find(({ id }) => id === workout.placeId)?.name] : []),
              `about ${estimateMinutes(workout.exercises)} min`,
            ].join(" · ")}
          </p>
          <ul className="target-list">
            {workout.exercises.map((exercise, index) => (
              <li key={index} className={pairClass(workout.exercises, index)}>
                <span>{findExercise(exercise.exerciseId)?.name}</span>
                <span className="muted">{describeTarget(exercise, exercise.sets)}</span>
              </li>
            ))}
          </ul>
          {workout.exercises.some(({ paired }) => paired) && <p className="muted">A line on the left marks a pair to switch between.</p>}
        </section>
      ))}

      {answers.cardio.length > 0 && (
        <section className="habit-card" aria-labelledby="cardio-heading">
          <h2 id="cardio-heading">Cardio</h2>
          <ul className="target-list">
            {answers.cardio.map((kind, index) => (
              <li key={index}>
                <span>
                  {activityName(kind.activity)}
                  <span className="of-goal">{describeCardio(kind)}</span>
                </span>
                <span className="muted">{listDays(kind.weekdays)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {workouts.length > 0 && (
        <section className="habit-card" aria-labelledby="sets-heading">
          <h2 id="sets-heading">Sets a week</h2>
          <p className="muted">Out of what suits your goal. A set counts as half for muscles that only help.</p>
          <MuscleList label="Sets a week" sets={sets} goals={weeklyTargets(answers)} />
          {gaps.map((gap) => (
            <p key={gap}>{gap}</p>
          ))}
        </section>
      )}

      <WorkoutSources />

      {failed && (
        <p className="error" role="alert">
          This couldn't be saved on your device. Try again.
        </p>
      )}
      {isCurrent ? (
        <button
          type="button"
          className="secondary danger"
          onClick={async () => {
            await saveWorkoutPlan(null);
            onUndoable("Plan deleted", () => saveWorkoutPlan(saved));
            closeToTab("/workouts");
          }}
        >
          Delete plan
        </button>
      ) : (
        <button type="button" className="primary" onClick={save}>
          Use this plan
        </button>
      )}
    </>
  );
}

function answerRows(answers: PlanAnswers, places: Place[]): [Step, string, string][] {
  const { goal, experience, days, minutes, pairs, focus, easyOn, cardio } = answers;
  const used = places.filter(({ id }) => days.some(({ placeId }) => placeId === id)).map(({ name }) => name);
  const areas = focus.map((area) => FOCUS_AREAS[area as FocusArea]?.label ?? area);
  const joints = easyOn.map((joint) => JOINTS[joint as Joint]?.toLowerCase() ?? joint);
  const hasStrength = days.length > 0;
  const rows: [Step, string, string][] = [
    ["goal", "Goal", GOAL_LABELS[goal]],
    ["experience", "Experience", EXPERIENCE.find(({ value }) => value === experience)!.label],
    [
      "days",
      "Days and time",
      hasStrength ? `${listDays(days.map(({ weekday }) => weekday))}, ${minutes} minutes${pairs ? ", in pairs" : ""}` : "No strength training",
    ],
    ["places", "Places and equipment", used.join(", ")],
    ["focus", "Focus", [areas.join(", ") || "None", ...(joints.length > 0 ? [`easy on ${joints.join(", ")}`] : [])].join(", ")],
    ["cardio", "Cardio", cardio.map(({ activity, weekdays, minutes }) => `${activityName(activity)} ${weekdays.length} × ${minutes} min`).join(", ") || "None"],
  ];
  return rows.filter(([step]) => hasStrength || (step !== "places" && step !== "focus"));
}
