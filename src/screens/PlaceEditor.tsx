import { useState, type FormEvent } from "react";
import { CheckGroup } from "../components/CheckGroup.tsx";
import { Choice } from "../components/Choice.tsx";
import { Field, NumberField, SelectField } from "../components/Field.tsx";
import { parseAmount, parseDecimal } from "../numbers.ts";
import { savePlace } from "../storage/index.ts";
import type { Place } from "../types.ts";
import {
  BARS,
  DUMBBELL_SIZES,
  EQUIPMENT,
  isBar,
  KETTLEBELL_SIZES,
  PLATE_SIZES,
  PRESETS,
  range,
  type EquipmentId,
} from "../workouts/equipment.ts";

const MAX_NAME_LENGTH = 40;
const MAX_KG = 200;
const PLATE_COUNTS = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20];
/** Useless without plates. */
const NEEDS_PLATES: EquipmentId[] = ["barbell", "ez-bar", "trap-bar", "dip-belt"];

type Setup = Omit<Place, "id" | "name" | "createdAt" | "updatedAt">;
type Errors = { name?: string; preset?: string; weights?: string };

type Props = {
  /** `undefined` for a new one. */
  place: Place | undefined;
  otherNames: string[];
  onSaved: (place: Place) => void;
  /** Why it can't be deleted, if so. */
  keepReason?: string | null;
  onDelete?: () => void;
};

/** Where the user trains, with everything that's there. */
export function PlaceEditor({ place, otherNames, onSaved, keepReason, onDelete }: Props) {
  const [preset, setPreset] = useState<string | null>(null);
  const [name, setName] = useState(place?.name ?? "");
  const [setup, setSetup] = useState<Setup | null>(place ? structuredClone(place) : null);
  const [bars, setBars] = useState<Record<string, string>>(() => textsOf(place?.bars ?? {}));
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);

  function choosePreset(id: string) {
    const chosen = PRESETS.find((item) => item.id === id)!;
    const suggested = PRESETS.map((item) => defaultName(item.id));
    if (name.trim() === "" || suggested.includes(name)) setName(otherNames.includes(defaultName(id)) ? "" : defaultName(id));
    setPreset(id);
    setSetup(structuredClone(chosen.setup));
    setBars(textsOf(chosen.setup.bars));
    setErrors({});
  }

  const change = (next: Partial<Setup>) => {
    setSetup((current) => current && { ...current, ...next });
    setErrors({});
  };

  function changeEquipment(group: readonly { id: EquipmentId }[], chosen: EquipmentId[]) {
    if (!setup) return;
    const others = setup.equipment.filter((id) => !group.some((item) => item.id === id));
    const equipment = [...others, ...chosen];
    const added = chosen.filter((id) => !setup.equipment.includes(id));
    if (added.some((id) => NEEDS_PLATES.includes(id)) && !equipment.includes("plates")) equipment.push("plates");
    for (const id of added) if (isBar(id) && !bars[id]) setBars((current) => ({ ...current, [id]: String(BARS[id]) }));
    change({ equipment });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!setup) return setErrors({ preset: "Choose the closest one. You can change everything after that." });
    const weighed = setup.equipment.filter(isBar).map((id) => [id, parseDecimal(bars[id] ?? "")] as const);
    const has = (id: EquipmentId) => setup.equipment.includes(id);
    const found: Errors = {};
    if (trimmed === "") found.name = "Enter a name.";
    else if (otherNames.includes(trimmed)) found.name = "You already have a place with this name.";
    if (weighed.some(([, kg]) => kg === null || kg > MAX_KG)) found.weights = "Enter what the empty bar weighs.";
    if (has("dumbbells") && setup.dumbbells.length === 0) found.weights = "Choose the dumbbells you have, or turn them off above.";
    if (has("kettlebells") && setup.kettlebells.length === 0) found.weights = "Choose the kettlebells you have, or turn them off above.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const now = new Date().toISOString();
    const saved: Place = {
      ...setup,
      id: place?.id ?? crypto.randomUUID(),
      name: trimmed,
      bars: Object.fromEntries(weighed.map(([id, kg]) => [id, kg!])),
      createdAt: place?.createdAt ?? now,
      updatedAt: now,
    };
    try {
      await savePlace(saved);
      onSaved(saved);
    } catch {
      setFailed(true);
    }
  }

  return (
    <form className="form plan-form" onSubmit={submit} noValidate>
      {!place && (
        <Choice
          label="What's there?"
          hint="A starting point. Change what differs below."
          options={PRESETS.map(({ id, label, detail }) => ({ value: id, label, detail }))}
          value={preset}
          error={errors.preset}
          onChange={choosePreset}
        />
      )}
      {setup && (
        <>
          <Field
            label="Name of this place"
            autoCapitalize="sentences"
            maxLength={MAX_NAME_LENGTH}
            value={name}
            error={errors.name}
            onValueChange={(value) => {
              setName(value);
              setErrors({});
            }}
          />
          <section className="equipment" aria-labelledby="equipment-heading">
            <h2 id="equipment-heading">Equipment</h2>
            {EQUIPMENT.map(({ group, items }) => {
              const chosen = items.map(({ id }) => id).filter((id) => setup.equipment.includes(id));
              return (
                <details key={group}>
                  <summary>
                    <span>{group}</span>
                    <span className="muted">
                      {chosen.length} of {items.length}
                    </span>
                  </summary>
                  <CheckGroup
                    label={group}
                    hideLabel
                    options={items.map(({ id, label }) => ({ value: id as EquipmentId, label }))}
                    values={chosen}
                    onChange={(values) => changeEquipment(items, values)}
                  />
                </details>
              );
            })}
          </section>
          <Weights setup={setup} bars={bars} onChange={change} onBarChange={(id, kg) => {
            setBars((current) => ({ ...current, [id]: kg }));
            setErrors({});
          }} />
        </>
      )}
      {errors.weights && (
        <p className="error" role="alert">
          {errors.weights}
        </p>
      )}
      {failed && (
        <p className="error" role="alert">
          This couldn't be saved on your device. Try again.
        </p>
      )}
      <button type="submit" className="primary">
        Save place
      </button>
      {onDelete &&
        (keepReason ? (
          <p className="muted">{keepReason}</p>
        ) : (
          <button type="button" className="secondary danger" onClick={onDelete}>
            Delete place
          </button>
        ))}
    </form>
  );
}

const textsOf = (bars: Record<string, number>): Record<string, string> =>
  Object.fromEntries(Object.entries(bars).map(([id, kg]) => [id, String(kg)]));
const defaultName = (preset: string): string => (preset === "gym" ? "Gym" : "Home");

type WeightsProps = {
  setup: Setup;
  bars: Record<string, string>;
  onChange: (next: Partial<Setup>) => void;
  onBarChange: (id: string, kg: string) => void;
};

function Weights({ setup, bars, onChange, onBarChange }: WeightsProps) {
  const has = (id: EquipmentId) => setup.equipment.includes(id);
  const items = EQUIPMENT.flatMap((group) => group.items.map((item) => ({ id: item.id as EquipmentId, label: item.label })));
  const barItems = items.filter(({ id }) => isBar(id) && has(id));
  const countOf = (kg: number) => setup.plates.find((plate) => plate.kg === kg)?.count ?? 0;
  const setCount = (kg: number, count: number) => {
    const others = setup.plates.filter((plate) => plate.kg !== kg);
    onChange({ plates: [...others, ...(count > 0 ? [{ kg, count }] : [])].sort((a, b) => a.kg - b.kg) });
  };
  const plateSizes = [...new Set([...PLATE_SIZES, ...setup.plates.map(({ kg }) => kg)])].sort((a, b) => a - b);

  return (
    <>
      {has("dumbbells") && (
        <WeightSet
          label="Dumbbells in kg"
          sizes={DUMBBELL_SIZES}
          weights={setup.dumbbells}
          pairs={setup.dumbbellPairs}
          onChange={(dumbbells) => onChange({ dumbbells })}
          onPairsChange={(dumbbellPairs) => onChange({ dumbbellPairs })}
        />
      )}
      {has("kettlebells") && (
        <WeightSet
          label="Kettlebells in kg"
          sizes={KETTLEBELL_SIZES}
          weights={setup.kettlebells}
          pairs={setup.kettlebellPairs}
          onChange={(kettlebells) => onChange({ kettlebells })}
          onPairsChange={(kettlebellPairs) => onChange({ kettlebellPairs })}
        />
      )}
      {barItems.length > 0 && (
        <fieldset>
          <legend>Empty bars in kg</legend>
          <div className="field-grid reminder-fields">
            {barItems.map(({ id, label }) => (
              <NumberField key={id} label={label} value={bars[id] ?? ""} onValueChange={(kg) => onBarChange(id, kg)} />
            ))}
          </div>
        </fieldset>
      )}
      {has("plates") && (
        <fieldset>
          <legend>Plates</legend>
          <p className="muted">How many there are of each, in all. With enough for anything, choose 4 or more.</p>
          <div className="plates reminder-fields">
            {plateSizes.map((kg) => (
              <SelectField
                key={kg}
                label={`${kg} kg`}
                options={[...new Set([...PLATE_COUNTS, countOf(kg)])].sort((a, b) => a - b).map((value) => ({ value, label: String(value) }))}
                value={countOf(kg)}
                onChange={(count) => setCount(kg, count)}
              />
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

type WeightSetProps = {
  label: string;
  sizes: number[];
  /** Sorted. */
  weights: number[];
  pairs: boolean;
  onChange: (weights: number[]) => void;
  onPairsChange: (pairs: boolean) => void;
};

const sorted = (weights: number[]): number[] => [...new Set(weights)].sort((a, b) => a - b);

/** Which weights there are: tapped one by one, or a whole range for those that can be set. */
function WeightSet({ label, sizes, weights, pairs, onChange, onPairsChange }: WeightSetProps) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [step, setStep] = useState("");
  const [error, setError] = useState<string | null>(null);

  function addRange() {
    const [low, high] = [parseAmount(from), parseAmount(to) ?? parseAmount(from)];
    const by = parseAmount(step) ?? (low === high ? 1 : null);
    if (low === null || high === null || by === null || low > high || high > MAX_KG || (high - low) / by > 200) {
      return setError("Enter the lightest, the heaviest and the step between them.");
    }
    setError(null);
    onChange(sorted([...weights, ...range(low, high, by)]));
    setFrom("");
    setTo("");
    setStep("");
  }

  return (
    <fieldset className="weight-set">
      <legend>{label}</legend>
      <p className="muted">Tap the ones you have, or add a range.</p>
      <div className="weight-sizes">
        {sorted([...sizes, ...weights]).map((kg) => (
          <button
            key={kg}
            type="button"
            aria-pressed={weights.includes(kg)}
            aria-label={`${kg} kg`}
            onClick={() => onChange(weights.includes(kg) ? weights.filter((other) => other !== kg) : sorted([...weights, kg]))}
          >
            {kg}
          </button>
        ))}
      </div>
      <div className="weight-range">
        <NumberField label="From" value={from} onValueChange={setFrom} />
        <NumberField label="To" value={to} onValueChange={setTo} />
        <NumberField label="Step" value={step} onValueChange={setStep} />
        <button type="button" className="secondary" onClick={addRange}>
          Add
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {weights.length > 0 && (
        <button type="button" className="secondary" onClick={() => onChange([])}>
          Clear all
        </button>
      )}
      <Choice
        label="Two of each?"
        hint="For exercises with one in each hand."
        columns
        options={[
          { value: true, label: "Yes" },
          { value: false, label: "No, only one" },
        ]}
        value={pairs}
        onChange={onPairsChange}
      />
    </fieldset>
  );
}
