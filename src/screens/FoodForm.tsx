import { useState, type FormEvent } from "react";
import { Field, NumberField } from "../components/Field.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { userFoodRef } from "../foods/catalog.ts";
import { parseFoodFields, type FoodErrors, type FoodFields } from "../foods/food-input.ts";
import type { LookupResult } from "../foods/lookup.ts";
import { MACRO_LABELS, MACROS } from "../nutrition.ts";
import { goBack, path, replaceScreen } from "../router.ts";
import { addUserFood, deleteUserFood, updateUserFood, type UserFoodInput } from "../storage/index.ts";
import type { Measure, Unit, UserFood } from "../types.ts";

const text = (value: number | null | undefined): string => String(value ?? "");

const LOOKUP_NOTES = {
  missing: "This barcode isn't on Open Food Facts. Copy the values from the label.",
  offline: "This barcode isn't in the food list, and you're offline. Copy the values from the label.",
  busy: "Open Food Facts is getting too many requests. Copy the values from the label, or scan again in a minute.",
  failed: "Open Food Facts couldn't be reached. Copy the values from the label, or scan again later.",
};

function lookupNote(result: LookupResult): string {
  if (result.status !== "found") return LOOKUP_NOTES[result.status];
  if (!result.per100) return "Open Food Facts has no usable calories for this product. Copy the values from the label.";
  return "Found on Open Food Facts. Check the values against the label before you continue.";
}

type NewFoodProps = {
  name: string;
  /** Set if the food was scanned. */
  code: string | null;
  lookup: LookupResult | null;
  day: string | null;
  dayLabel: string | null;
};

/** Adds a food by hand, or reviews one found by its barcode, then continues to its amount. */
export function NewFood({ name, code, lookup, day, dayLabel }: NewFoodProps) {
  const found = lookup?.status === "found" ? lookup : null;
  return (
    <>
      <ScreenHeader title={found?.per100 ? "Check food" : "Add manually"} detail={dayLabel} back={path("/add", { day })} />
      <main>
        <FoodForm
          initial={{
            name: found?.name ?? name,
            brand: found?.brand ?? "",
            package: text(packageSize(found?.measure)),
            kcal: text(found?.per100?.kcal),
            protein: text(found?.per100?.protein),
            carbs: text(found?.per100?.carbs),
            fat: text(found?.per100?.fat),
          }}
          measure={found?.measure}
          code={code}
          note={lookup && lookupNote(lookup)}
          submitLabel="Continue"
          onSubmit={async (food) => {
            const id = await addUserFood(food, { code, source: found?.per100 ? "off" : "manual" });
            replaceScreen(path("/add", { day, food: userFoodRef(id) }));
          }}
        />
      </main>
    </>
  );
}

/** Edits or deletes a food the user added. */
export function EditFood({ food, onDeleted }: { food: UserFood | undefined; onDeleted: (food: UserFood) => void }) {
  const back = path("/my-foods");
  return (
    <>
      <ScreenHeader title="Edit food" back={back} />
      <main>
        {food ? (
          <FoodForm
            initial={{
              name: food.name,
              brand: food.brand ?? "",
              package: text(packageSize(food)),
              kcal: text(food.per100.kcal),
              protein: text(food.per100.protein),
              carbs: text(food.per100.carbs),
              fat: text(food.per100.fat),
            }}
            measure={food}
            code={food.code}
            submitLabel="Save"
            onSubmit={async (input) => {
              await updateUserFood(food.id, input);
              goBack(back);
            }}
          >
            <p className="muted">Days you've already logged keep the old values.</p>
            <button
              type="button"
              className="secondary danger"
              onClick={async () => {
                await deleteUserFood(food.id);
                onDeleted(food);
                goBack(back);
              }}
            >
              Delete food
            </button>
          </FoodForm>
        ) : (
          <p className="empty">This food has been deleted.</p>
        )}
      </main>
    </>
  );
}

const UNITS: Unit[] = ["g", "ml"];

const packageSize = (measure: Measure | undefined): number | undefined =>
  measure?.portions?.find((portion) => portion.kind === "package")?.amount;

type FormProps = {
  initial: FoodFields;
  measure: Measure | undefined;
  code: string | null;
  note?: string | null;
  submitLabel: string;
  onSubmit: (food: UserFoodInput) => Promise<void>;
  children?: React.ReactNode;
};

function FoodForm({ initial, measure, code, note, submitLabel, onSubmit, children }: FormProps) {
  const [fields, setFields] = useState(initial);
  const [unit, setUnit] = useState<Unit>(measure?.unit ?? "g");
  const [errors, setErrors] = useState<FoodErrors>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const bind = (key: keyof FoodFields) => ({
    value: fields[key],
    error: errors[key],
    onValueChange: (value: string) => {
      setFields((current) => ({ ...current, [key]: value }));
      setErrors((current) => ({ ...current, [key]: undefined }));
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const result = parseFoodFields(fields);
    if ("errors" in result) {
      setErrors(result.errors);
      // After the errors are on screen, go to the first field that has one.
      requestAnimationFrame(() => form.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus());
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const { packageSize, ...food } = result.food;
      // Piece and serving sizes aren't in the form. They only still fit if the unit is the same.
      const others = unit === measure?.unit ? (measure.portions ?? []).filter(({ kind }) => kind !== "package") : [];
      const portions = [...(packageSize === null ? [] : [{ kind: "package" as const, amount: packageSize }]), ...others];
      await onSubmit({ ...food, unit, portions });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {note && <p role="status">{note}</p>}
      {code && <p className="muted">Barcode {code}</p>}
      <Field label="Name" lang="cs" autoFocus={initial.name === ""} {...bind("name")} />
      <div className="field-grid">
        <Field label="Brand (optional)" lang="cs" {...bind("brand")} />
        <NumberField label={`Package in ${unit}`} {...bind("package")} />
      </div>
      <fieldset>
        <legend>Per 100 {unit}</legend>
        <div className="segments" role="group" aria-label="Unit">
          {UNITS.map((option) => (
            <button key={option} type="button" aria-pressed={unit === option} onClick={() => setUnit(option)}>
              {option === "g" ? "Grams" : "Millilitres"}
            </button>
          ))}
        </div>
        <p className="muted">Leave a value empty if the label doesn't show it.</p>
        <div className="field-grid">
          <NumberField label="Energy in kcal" autoFocus={initial.name !== "" && initial.kcal === ""} {...bind("kcal")} />
          {MACROS.map((macro) => (
            <NumberField key={macro} label={`${MACRO_LABELS[macro]} in g`} {...bind(macro)} />
          ))}
        </div>
      </fieldset>
      {failed && (
        <p className="error" role="alert">
          This couldn't be saved on your device. Try again.
        </p>
      )}
      <button type="submit" className="primary" disabled={saving}>
        {submitLabel}
      </button>
      {children}
    </form>
  );
}
