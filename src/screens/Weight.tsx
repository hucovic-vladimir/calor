import { useState, type FormEvent } from "react";
import { NumberField } from "../components/Field.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { formatFullDate, localDay } from "../dates.ts";
import { isAsExpected, trendAt, type Measurement } from "../goals/measure.ts";
import { formatKg } from "../goals/plan.ts";
import { parseWeight, WEIGHT_ERROR } from "../goals/plan-input.ts";
import { formatAboutKcal } from "../numbers.ts";
import { closeToTab } from "../router.ts";
import { deleteWeighIn, saveWeighIn } from "../storage/index.ts";
import type { WeighIn } from "../types.ts";

type Props = {
  /** null means today, decided at the moment of saving. */
  day: string | null;
  dayLabel: string | null;
  today: string;
  weighIns: WeighIn[];
  measured: Measurement | null;
  onDeleted: (weighIn: WeighIn) => void;
};

export function Weight({ day, dayLabel, today, weighIns, measured, onDeleted }: Props) {
  return (
    <>
      <ScreenHeader title="Weight" detail={dayLabel} back="/" />
      <main>
        <WeightForm key={day} {...{ day, today, weighIns, onDeleted }} />
        {measured && (
          <section className="goal-check" aria-labelledby="goal-check-heading">
            <h2 id="goal-check-heading">Goal check</h2>
            <p data-testid="goal-check">{checkText(measured)}</p>
          </section>
        )}
      </main>
    </>
  );
}

type FormProps = Pick<Props, "day" | "today" | "weighIns" | "onDeleted">;

function WeightForm({ day, today, weighIns, onDeleted }: FormProps) {
  const date = day ?? today;
  const saved = weighIns.find((item) => item.date === date);
  const [text, setText] = useState(saved ? String(saved.weightKg) : "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const weightKg = parseWeight(text);
  const usual = trendAt(weighIns.filter((item) => item !== saved), date);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (weightKg === null) {
      setError(WEIGHT_ERROR);
      return;
    }
    setSaving(true);
    try {
      await saveWeighIn(day ?? localDay(), weightKg);
      closeToTab("/");
    } catch {
      setError("This couldn't be saved on your device. Try again.");
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <NumberField
        label="Weight in kg"
        className="amount-input"
        autoFocus
        value={text}
        error={error}
        onFocus={(event) => event.currentTarget.select()}
        onValueChange={(value) => {
          setText(value);
          setError(null);
        }}
      />
      <p role="status">{weightKg !== null && usual !== null && unusualText(weightKg, usual)}</p>
      <p className="muted">Best in the morning, before eating. Once a week is enough.</p>
      <button type="submit" className="primary" disabled={saving}>
        Save
      </button>
      {saved && (
        <button
          type="button"
          className="secondary danger"
          onClick={async () => {
            await deleteWeighIn(saved.date);
            onDeleted(saved);
            closeToTab("/");
          }}
        >
          Delete weight
        </button>
      )}
    </form>
  );
}

/** Typing 58 instead of 85 would spoil the trend, but a real change must stay possible. */
function unusualText(weightKg: number, usual: number): string | null {
  const difference = weightKg - usual;
  if (Math.abs(difference) < Math.max(3, usual * 0.04)) return null;
  return `That's ${formatKg(Math.abs(difference))} ${difference > 0 ? "more" : "less"} than your other weigh-ins around this day. Is the number right?`;
}

function checkText(measured: Measurement): string {
  switch (measured.status) {
    case "tooEarly":
      return `From ${formatFullDate(measured.from)}, your weigh-ins and food log can show whether your calorie goal fits.`;
    case "fewWeighIns":
      return "To check your calorie goal, the app needs at least 4 weigh-ins over 3 weeks or more.";
    case "oldWeighIn":
      return "To check your calorie goal, the app needs a weigh-in from the last 7 days.";
    case "fewFoodDays":
      return "To check your calorie goal, the app needs all your food on at least 3 of 4 days.";
    case "mismatch":
      return "Your weigh-ins and food log don't fit together, so your calorie goal can't be checked. Some food is probably missing from the log.";
    case "ready":
      return `Your weigh-ins and food log say you use ${formatAboutKcal(measured.uses)} a day at your current weight.${
        isAsExpected(measured) ? " That's close to what your goals were calculated with." : ""
      }`;
  }
}
