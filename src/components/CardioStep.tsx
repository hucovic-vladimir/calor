import { useState } from "react";
import { EVERY_DAY } from "../habits/habits.ts";
import type { CardioKind, Intervals, Place, Zone } from "../types.ts";
import {
  activityName,
  ALL_ZONES,
  CARDIO_MINUTES,
  heartRange,
  intervalMinutes,
  INTERVALS,
  isHard,
  loadsJoint,
  sortActivities,
  suggestCardio,
  suggestDays,
  suggestShortCardio,
  weeklyMinutes,
  withZone,
  ZONES,
} from "../workouts/cardio.ts";
import { describeZone, listDays } from "../workouts/describe.ts";
import { readAge, readMaxHeartRate, toHeart, type Draft } from "../workouts/draft.ts";
import { JOINTS } from "../workouts/exercise.ts";
import { Choice } from "./Choice.tsx";
import { NumberField, SelectField } from "./Field.tsx";
import { WeekdayPicker } from "./WeekdayPicker.tsx";

type Mode = "none" | "suggested" | "short" | "own";

type Props = {
  draft: Draft;
  places: Place[];
  /** Whether to mark what is missing or wrong. */
  showErrors: boolean;
  change: (next: Partial<Draft>) => void;
};

const isEqual = (a: CardioKind[], b: CardioKind[]): boolean => JSON.stringify(a) === JSON.stringify(b);

/** For example "3 × 30 min a week in zone 2". */
const describeKinds = (kinds: CardioKind[]): string =>
  kinds.map(({ zone, minutes, weekdays }) => `${weekdays.length} × ${minutes} min in zone ${zone}`).join(" and ") + " a week";

/** Optional cardio: how much, how hard, and on which days. */
export function CardioStep({ draft, places, showErrors, change }: Props) {
  const { goal, experience, easyOn, cardio } = draft;
  const strengthDays = draft.days.map(({ weekday }) => weekday);
  const situation = { goal: goal!, experience: experience!, easyOn, strengthDays, places };
  const [suggested, short] = [suggestCardio(situation), suggestShortCardio(situation)];
  const [mode, setMode] = useState<Mode>(() => {
    if (cardio.length === 0) return "none";
    return isEqual(cardio, suggested) ? "suggested" : isEqual(cardio, short) ? "short" : "own";
  });
  const choose = (next: Mode) => {
    setMode(next);
    if (next === "none") change({ cardio: [] });
    if (next === "suggested" || (next === "own" && cardio.length === 0)) change({ cardio: suggested });
    if (next === "short") change({ cardio: short });
  };
  const changeKinds = (kinds: CardioKind[]) => {
    setMode("own");
    change({ cardio: kinds });
  };
  const used = cardio.flatMap(({ weekdays }) => weekdays);
  const shared = EVERY_DAY.filter((weekday) => used.includes(weekday) && strengthDays.includes(weekday));
  const total = weeklyMinutes(cardio);

  return (
    <>
      <Choice<Mode>
        label={strengthDays.length > 0 ? "Add cardio? (optional)" : "How much cardio?"}
        hint="It's good for your heart, and doesn't hold back your muscles."
        options={[
          ...(strengthDays.length > 0 ? [{ value: "none" as const, label: "No cardio" }] : []),
          { value: "suggested", label: "Suggested for your goal", detail: describeKinds(suggested) },
          { value: "short", label: "Little time", detail: `Hard intervals, ${describeKinds(short)}` },
          { value: "own", label: "Your own choice" },
        ]}
        value={mode}
        onChange={choose}
      />
      {cardio.map((kind, index) => (
        <KindFields
          key={index}
          {...{ kind, draft, places, showErrors }}
          title={cardio.length > 1 ? `Cardio ${index + 1}` : "Cardio"}
          taken={cardio.flatMap((other) => (other === kind ? [] : other.weekdays))}
          onChange={(next) => changeKinds(cardio.map((other) => (other === kind ? next : other)))}
          {...(cardio.length > 1 && { onRemove: () => changeKinds(cardio.filter((other) => other !== kind)) })}
        />
      ))}
      {cardio.length > 0 && (
        <>
          {used.length < EVERY_DAY.length && (
            <button
              type="button"
              className="secondary"
              onClick={() => changeKinds([...cardio, { ...suggested[0]!, weekdays: suggestDays(1, strengthDays, used) }])}
            >
              Add another kind
            </button>
          )}
          <section className="card" aria-label="In all">
            <p data-testid="cardio-total">
              <strong>{total} min a week.</strong> For health, the WHO advises 150 to 300 at a moderate pace, or 75 to 150 at a hard one.
            </p>
            {goal === "lose" && total < 150 && <p>After each complete week, the app offers 5 more minutes, up to 150 a week.</p>}
            {shared.length > 0 && <p>On {listDays(shared)}, do it after the weights. Right before them, it can tire you.</p>}
            {cardio.some(({ zone }) => isHard(zone)) && <p>If you're new to cardio, start with an easy zone for a few weeks.</p>}
          </section>
          <HeartFields {...{ draft, showErrors, change }} />
        </>
      )}
    </>
  );
}

type KindProps = Pick<Props, "draft" | "places" | "showErrors"> & {
  kind: CardioKind;
  title: string;
  /** Days that another kind uses. */
  taken: number[];
  onChange: (kind: CardioKind) => void;
  onRemove?: () => void;
};

function KindFields({ kind, title, draft, places, showErrors, taken, onChange, onRemove }: KindProps) {
  const { activity, zone, weekdays } = kind;
  const joint = loadsJoint(activity, draft.easyOn);
  return (
    <section className="habit-card cardio-kind" aria-label={title}>
      <h2>{title}</h2>
      <SelectField
        label="Activity"
        options={sortActivities({ places, easyOn: draft.easyOn }).map(({ id, label }) => ({ value: id, label }))}
        value={activity}
        onChange={(next) => onChange({ ...kind, activity: next })}
      />
      {joint && (
        <p>
          {activityName(activity)} loads your {JOINTS[joint].toLowerCase()} a lot.
        </p>
      )}
      <div>
        <ZoneField zone={zone} onChange={(next) => onChange(withZone(kind, next))} />
        <p className="muted">{describeFeel(zone, toHeart(draft))}</p>
      </div>
      <LengthField kind={kind} onChange={(next) => onChange({ ...kind, ...next })} />
      <WeekdayPicker
        label="Days"
        {...{ weekdays, taken }}
        error={showErrors && weekdays.length === 0 ? "Choose at least one day." : null}
        onChange={(next) => onChange({ ...kind, weekdays: next })}
      />
      {onRemove && (
        <button type="button" className="secondary danger" onClick={onRemove}>
          Remove
        </button>
      )}
    </section>
  );
}

/** For example "You can talk in full sentences. About 115–134 beats a minute." */
export function describeFeel(zone: Zone, heart: Parameters<typeof heartRange>[1]): string {
  const range = heartRange(zone, heart);
  return `${ZONES[zone].feel}${range ? ` About ${range[0]}–${range[1]} beats a minute.` : ""}`;
}

export const ZoneField = ({ zone, onChange }: { zone: Zone; onChange: (zone: Zone) => void }) => (
  <SelectField label="How hard" options={ALL_ZONES.map((value) => ({ value, label: describeZone(value) }))} value={zone} onChange={onChange} />
);

function LengthField({ kind, onChange }: { kind: CardioKind; onChange: (next: Pick<CardioKind, "minutes" | "intervals">) => void }) {
  const { zone, minutes, intervals } = kind;
  if (intervals) {
    const presets = INTERVALS[zone === 4 ? 4 : 5];
    const same = (other: Intervals) => JSON.stringify(other) === JSON.stringify(intervals);
    return (
      <SelectField
        label="Intervals"
        options={presets.map((value) => ({
          value,
          label: `${value.count} × ${value.workMinutes} min (${intervalMinutes(value)} in all)`,
        }))}
        value={presets.find(same) ?? presets[0]!}
        onChange={(next) => onChange({ intervals: next, minutes: intervalMinutes(next) })}
      />
    );
  }
  // After building up, it can be something in between.
  const options = [...new Set([...CARDIO_MINUTES, minutes])].sort((a, b) => a - b);
  return (
    <SelectField
      label="Time"
      options={options.map((value) => ({ value, label: `${value} min` }))}
      value={minutes}
      onChange={(next) => onChange({ minutes: next, intervals: null })}
    />
  );
}

function HeartFields({ draft, showErrors, change }: Pick<Props, "draft" | "showErrors" | "change">) {
  return (
    <fieldset>
      <legend>Your heart rate (optional)</legend>
      <div className="field-grid reminder-fields">
        <NumberField
          label="Age"
          inputMode="numeric"
          value={draft.age}
          error={showErrors && readAge(draft) === null ? "Enter 18 to 100, or leave it empty." : null}
          onValueChange={(age) => change({ age })}
        />
        <NumberField
          label="Highest, if known"
          inputMode="numeric"
          value={draft.maxHeartRate}
          error={showErrors && readMaxHeartRate(draft) === null ? "Enter 120 to 230, or leave it empty." : null}
          onValueChange={(maxHeartRate) => change({ maxHeartRate })}
        />
      </div>
      <p className="muted note">
        The app estimates the ranges from your age. They can be well off for one person, so go by how it feels if the two differ.
      </p>
      <details className="note">
        <summary>All zones</summary>
        <ul className="target-list" aria-label="Zones">
          {ALL_ZONES.map((zone) => (
            <li key={zone}>
              <span>
                {describeZone(zone)}
                <span className="of-goal">{describeFeel(zone, toHeart(draft))}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </fieldset>
  );
}
