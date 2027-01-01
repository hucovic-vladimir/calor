import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Choice } from "../components/Choice.tsx";
import { ExternalLink } from "../components/ExternalLink.tsx";
import { Field, NumberField } from "../components/Field.tsx";
import type { PreviousGoals } from "../components/GoalNote.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { daysBetween, formatFullDate } from "../dates.ts";
import { restingKcal } from "../goals/energy.ts";
import { currentWeight, hasReachedTarget, RECENT_DAYS, roundActivity, type Measurement } from "../goals/measure.ts";
import {
  ACTIVITIES,
  assumesTraining,
  calculateGoals,
  formatKg,
  isMeasured,
  isUsable,
  KIND_LABELS,
  MIN_KCAL,
  needsTarget,
  type PlanResult,
} from "../goals/plan.ts";
import { firstTargetDay, lastTargetDay, parsePlanFields, type PlanErrors, type PlanFields } from "../goals/plan-input.ts";
import { formatAboutKcal, formatGrams, formatKcal } from "../numbers.ts";
import { MACRO_LABELS, MACROS } from "../nutrition.ts";
import { goBack, path } from "../router.ts";
import { saveGoalPlan } from "../storage/index.ts";
import type { GoalPlan as Plan, Goals, WeighIn } from "../types.ts";

const KINDS: { value: Plan["kind"]; label: string; detail: string }[] = [
  { value: "lose", label: KIND_LABELS.lose, detail: "Eat less, reach a target weight" },
  { value: "gain", label: KIND_LABELS.gain, detail: "Eat a bit more, with strength training" },
  { value: "recomposition", label: KIND_LABELS.recomposition, detail: "Less fat and more muscle at about the same weight, with strength training" },
  { value: "maintain", label: KIND_LABELS.maintain, detail: "Stay at your current weight" },
];

function initialFields(plan: Plan | null, weighIns: WeighIn[], today: string, useMeasured: boolean): PlanFields {
  const trend = currentWeight(weighIns, today);
  const weight = trend === null ? "" : String(Math.round(trend * 10) / 10);
  if (!plan) {
    return {
      kind: "lose",
      sex: null,
      age: "",
      height: "",
      weight,
      activity: null,
      strengthTraining: null,
      targetWeight: "",
      targetDay: "",
    };
  }
  const { target } = plan;
  const ended = target !== null && (today > target.day || hasReachedTarget(plan, weighIns, today));
  const isRecent = daysBetween(plan.startDay, today) <= RECENT_DAYS;
  return {
    kind: ended ? "maintain" : plan.kind,
    sex: plan.sex,
    age: String(plan.age),
    height: String(plan.heightCm),
    // An old weight is asked for again.
    weight: weight || (isRecent ? String(plan.weightKg) : ""),
    activity: useMeasured || isMeasured(plan.activity) ? "measured" : plan.activity,
    strengthTraining: plan.strengthTraining,
    targetWeight: target && !ended ? String(target.weightKg) : "",
    targetDay: target && !ended ? target.day : "",
  };
}

type Props = {
  today: string;
  saved: Plan | null;
  goals: Goals;
  weighIns: WeighIn[];
  measured: Measurement | null;
  /** Starts with the measured activity, and shows the result first. */
  useMeasured: boolean;
  /** Opened because of a workout plan, so strength training is filled in. */
  withTraining: boolean;
  /** Gets what was set before, for undoing it. */
  onSaved: (previous: PreviousGoals) => void;
};

/** Works out the daily goals from the user's weight and what they want to reach. */
export function GoalPlan({ today, saved, goals, weighIns, measured, useMeasured, withTraining, onSaved }: Props) {
  const isReady = measured?.status === "ready";
  const measuredActivity = isReady
    ? roundActivity(measured.activity)
    : saved && isMeasured(saved.activity)
      ? saved.activity
      : null;
  const measuredKcal = isReady ? measured.uses : saved && restingKcal(saved) * saved.activity;

  const [initial] = useState(() => initialFields(saved, weighIns, today, useMeasured && isReady));
  const [fields, setFields] = useState(withTraining ? { ...initial, strengthTraining: true } : initial);
  const [errors, setErrors] = useState<PlanErrors>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const resultSection = useRef<HTMLElement>(null);
  useEffect(() => {
    if (useMeasured) resultSection.current?.scrollIntoView();
  }, [useMeasured]);

  const parsed = useMemo(
    () => parsePlanFields(fields, today, { previous: saved, measuredActivity }),
    [fields, today, saved, measuredActivity],
  );
  const { plan, result } = useMemo(
    () => ("plan" in parsed ? { plan: parsed.plan, result: calculateGoals(parsed.plan) } : { plan: null, result: null }),
    [parsed],
  );

  function set<Key extends keyof PlanFields>(key: Key, value: PlanFields[Key]) {
    setFields((current) => ({ ...current, [key]: value }));
    // Another goal or weight can make the other fields right, so those are checked again later.
    setErrors((current) => (key === "kind" ? {} : { ...current, [key]: undefined }));
  }
  const bind = <Key extends "age" | "height" | "weight" | "targetWeight" | "targetDay">(key: Key) => ({
    value: fields[key],
    error: errors[key],
    onValueChange: (value: string) => set(key, value),
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    if ("errors" in parsed) {
      setErrors(parsed.errors);
      // After the errors are on screen, go to the first field that has one.
      requestAnimationFrame(() =>
        form.querySelector<HTMLInputElement>("[aria-invalid=true], [data-invalid=true] input")?.focus(),
      );
      return;
    }
    const calculated = calculateGoals(parsed.plan);
    if (!isUsable(calculated)) {
      form.querySelector<HTMLElement>("[data-problem]")?.focus();
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      // Filled in from the trend, it isn't something the user measured today.
      const weighedKg = fields.weight === initial.weight ? undefined : parsed.plan.weightKg;
      await saveGoalPlan(parsed.plan, calculated.goals, weighedKg);
      onSaved({ plan: saved, goals });
      goBack(path("/settings"));
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <>
      <ScreenHeader title="Calculate goals" back={path("/settings")} />
      <main>
        <form className="form plan-form" onSubmit={submit} noValidate>
          <p className="muted">
            For adults, and not during pregnancy or breastfeeding. If you have a medical condition, or have ever had an
            eating disorder, ask a doctor first.
          </p>
          <Choice label="Goal" options={KINDS} value={fields.kind} onChange={(kind) => set("kind", kind)} />

          <Choice
            label="Sex"
            hint="The formulas only exist for these two."
            columns
            options={[
              { value: "female", label: "Female" },
              { value: "male", label: "Male" },
            ]}
            value={fields.sex}
            error={errors.sex}
            onChange={(sex) => set("sex", sex)}
          />
          <div className="field-grid">
            <NumberField label="Age" {...bind("age")} />
            <NumberField label="Height in cm" {...bind("height")} />
            <NumberField label="Weight now in kg" {...bind("weight")} />
            {needsTarget(fields.kind) && <NumberField label="Target weight in kg" {...bind("targetWeight")} />}
          </div>
          {needsTarget(fields.kind) && (
            <Field
              label="Target date"
              type="date"
              min={firstTargetDay(today)}
              max={lastTargetDay(today)}
              {...bind("targetDay")}
            />
          )}

          <Choice
            label="Activity"
            hint="Not sure? Choose the lower one. It's easy to guess too high."
            options={[
              ...(measuredActivity === null || measuredKcal === null
                ? []
                : [{ value: "measured" as const, label: "Measured from your weigh-ins", detail: `You use ${formatAboutKcal(measuredKcal)} a day` }]),
              ...ACTIVITIES.map(({ value, label, example }) => ({ value, label, detail: example })),
            ]}
            value={fields.activity}
            error={errors.activity}
            onChange={(activity) => set("activity", activity)}
          />
          {!assumesTraining(fields.kind) && (
            <Choice
              label="Do you do strength training?"
              columns
              options={[
                { value: true, label: "Yes" },
                { value: false, label: "No" },
              ]}
              value={fields.strengthTraining}
              error={errors.strengthTraining}
              onChange={(strengthTraining) => set("strengthTraining", strengthTraining)}
            />
          )}

          <section ref={resultSection} className="plan-result" aria-labelledby="result-heading">
            <h2 id="result-heading">Your daily goals</h2>
            {plan && result ? (
              <Result plan={plan} result={result} onChooseDay={(day) => set("targetDay", day)} />
            ) : (
              <p className="muted">Fill in the form to see them.</p>
            )}
          </section>

          {failed && (
            <p className="error" role="alert">
              This couldn't be saved on your device. Try again.
            </p>
          )}
          <button type="submit" className="primary" disabled={saving}>
            Use these goals
          </button>
        </form>
      </main>
    </>
  );
}

/** Rounded up, so that something over a limit never looks the same as the limit. */
const percent = (share: number): string => `${(Math.ceil(share * 1000) / 10).toLocaleString("en-GB")}%`;
const aboutKcal = (value: number): string => `${formatKcal(Math.round(value / 10) * 10)} kcal`;

function problemText(plan: Plan, { problem, weeklyChange, surplus, goals }: PlanResult): string {
  switch (problem?.kind) {
    case "fast":
      return `This is fast: ${percent(weeklyChange)} of your weight a week. Up to 0.7% protects your muscles better.`;
    case "tooFast":
      return `That's too fast: ${percent(weeklyChange)} of your weight a week. The limit here is 1%.`;
    case "tooLittle":
      return `That would take ${formatKcal(goals.kcal)} kcal a day. The minimum here is ${formatKcal(MIN_KCAL[plan.sex])} kcal.`;
    case "tooMuch":
      return `That would take ${percent(surplus)} more calories than you use. Over 20% mostly adds fat.`;
    default:
      return "";
  }
}

type ResultProps = { plan: Plan; result: PlanResult; onChooseDay: (day: string) => void };

function Result({ plan, result, onChooseDay }: ResultProps) {
  const { goals, problem, stay } = result;
  return (
    <>
      {problem && (
        <div className="card" role="status" tabIndex={-1} data-problem>
          <p>
            <strong>{problemText(plan, result)}</strong>
          </p>
          {problem.betterDay ? (
            <button type="button" className="secondary" onClick={() => onChooseDay(problem.betterDay!)}>
              Use {formatFullDate(problem.betterDay)}
            </button>
          ) : (
            <p>No date in the next 2 years works. Choose a target closer to your weight now.</p>
          )}
        </div>
      )}
      {isUsable(result) && (
        <>
          <dl className="nutrients preview" data-testid="plan-goals">
            <div>
              <dt>Energy</dt>
              <dd>{formatKcal(goals.kcal)} kcal</dd>
            </div>
            {MACROS.map((macro) => (
              <div key={macro}>
                <dt>{MACRO_LABELS[macro]}</dt>
                <dd>{formatGrams(goals[macro])}</dd>
              </div>
            ))}
          </dl>
          {plan.target && stay !== null && (
            <p data-testid="plan-stay">
              Once you're at {formatKg(plan.target.weightKg)}, about {aboutKcal(stay)} a day keeps you there.
            </p>
          )}
          <p className="muted">
            {isMeasured(plan.activity)
              ? "This is still an estimate. Keep weighing in, and the app keeps checking it."
              : "This is an estimate. Weigh in about once a week: after 4 weeks, the app can compare it with your food log."}
            {plan.kind === "lose" &&
              !isMeasured(plan.activity) &&
              " In the first weeks you may lose more, because the body also loses water."}
          </p>
          <Explanation plan={plan} result={result} />
        </>
      )}
    </>
  );
}

function Explanation({ plan, result }: { plan: Plan; result: PlanResult }) {
  const { goals, resting, maintenance, proteinPerKg } = result;
  const { target } = plan;
  return (
    <details>
      <summary>How this is calculated</summary>
      <ol>
        <li>
          Your body uses about {aboutKcal(resting)} a day at rest, by the{" "}
          <ExternalLink href="https://doi.org/10.1093/ajcn/51.2.241">Mifflin-St Jeor equation</ExternalLink>.
        </li>
        <li>
          {isMeasured(plan.activity) ? (
            <>
              Your weigh-ins and food log show that you use {aboutKcal(maintenance)} in all (× {plan.activity.toFixed(2)}), which
              keeps you at {formatKg(plan.weightKg)}. The method is based on{" "}
              <ExternalLink href="https://doi.org/10.3945/ajcn.111.014399">a study from the NIH</ExternalLink>.
            </>
          ) : (
            <>
              With your activity (× {plan.activity}) that's {aboutKcal(maintenance)}, which keeps you at{" "}
              {formatKg(plan.weightKg)}. The activity levels are from the{" "}
              <ExternalLink href="https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf">
                EU food safety authority
              </ExternalLink>
              .
            </>
          )}
        </li>
        {target && (
          <li>
            To reach {formatKg(target.weightKg)} by {formatFullDate(target.day)}, you need {formatKcal(goals.kcal)} kcal, by
            the <ExternalLink href="https://doi.org/10.1016/S0140-6736(11)60812-X">NIH weight model</ExternalLink>. It
            includes that your body uses less energy as you eat and weigh less.
          </li>
        )}
        {plan.kind === "recomposition" && (
          <li>
            For recomposition it's slightly less than that. There is no proven formula for this goal, only studies showing
            that <ExternalLink href="https://doi.org/10.1111/sms.14075">a large deficit stops muscle gain</ExternalLink>.
          </li>
        )}
        <li>
          Protein is {proteinPerKg} g per kg of weight, from studies on{" "}
          {plan.strengthTraining ? (
            <ExternalLink href="https://doi.org/10.1186/s12970-017-0177-8">protein and exercise</ExternalLink>
          ) : (
            <ExternalLink href="https://doi.org/10.3945/ajcn.114.084038">protein and weight</ExternalLink>
          )}
          . It's limited at a high weight or with few calories.
        </li>
        <li>Fat is 30% of the calories, and carbs are the rest.</li>
      </ol>
    </details>
  );
}
