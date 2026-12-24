import { useState, type FormEvent } from "react";
import { Field, NumberField } from "../components/Field.tsx";
import { ScreenHeader } from "../components/ScreenHeader.tsx";
import { userFoodRef } from "../foods/catalog.ts";
import { parseFoodFields, type FoodErrors, type FoodFields } from "../foods/food-input.ts";
import { MACRO_LABELS, MACROS } from "../nutrition.ts";
import { goBack, path, replaceScreen } from "../router.ts";
import { addManualFood, deleteUserFood, updateUserFood } from "../storage/index.ts";
import type { UserFood } from "../types.ts";

/** Adds a food by hand, then continues to its amount. */
export function NewFood({ name, day, dayLabel }: { name: string; day: string | null; dayLabel: string | null }) {
  return (
    <>
      <ScreenHeader title="Add manually" detail={dayLabel} back={path("/add", { day })} />
      <main>
        <FoodForm
          initial={{ name, brand: "", kcal: "", protein: "", carbs: "", fat: "" }}
          submitLabel="Continue"
          onSubmit={async (food) => {
            const id = await addManualFood(food);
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
  const text = (value: number | null) => String(value ?? "");
  return (
    <>
      <ScreenHeader title="Edit food" back={back} />
      <main>
        {food ? (
          <FoodForm
            initial={{
              name: food.name,
              brand: food.brand ?? "",
              kcal: text(food.per100.kcal),
              protein: text(food.per100.protein),
              carbs: text(food.per100.carbs),
              fat: text(food.per100.fat),
            }}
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

type FormProps = {
  initial: FoodFields;
  submitLabel: string;
  onSubmit: (food: Parameters<typeof addManualFood>[0]) => Promise<void>;
  children?: React.ReactNode;
};

function FoodForm({ initial, submitLabel, onSubmit, children }: FormProps) {
  const [fields, setFields] = useState(initial);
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
      await onSubmit(result.food);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Name" lang="cs" autoFocus={initial.name === ""} {...bind("name")} />
      <Field label="Brand (optional)" lang="cs" {...bind("brand")} />
      <fieldset>
        <legend>Per 100 g or ml</legend>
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
