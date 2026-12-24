import { useState, type FormEvent, type ReactNode } from "react";
import { formatGrams, formatKcal, parseAmount } from "../numbers.ts";
import { MACRO_LABELS, MACROS, nutrientsFor } from "../nutrition.ts";
import type { Nutrients } from "../types.ts";
import { NumberField } from "./Field.tsx";

type Props = {
  name: string;
  brand: string | null;
  per100: Nutrients;
  initialAmount: number;
  onSubmit: (amount: number) => Promise<void>;
  children?: ReactNode;
};

/** Amount field with a live preview, used for new entries and for editing. */
export function AmountForm({ name, brand, per100, initialAmount, onSubmit, children }: Props) {
  const [text, setText] = useState(String(initialAmount));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const amount = parseAmount(text);
  const preview = amount === null ? null : nutrientsFor(per100, amount);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (amount === null) {
      setError("Enter an amount above 0, such as 150 or 12,5.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit(amount);
    } catch {
      setError("This couldn't be saved on your device. Try again.");
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="food-title">
        <p className="food-name" lang="cs">
          {name}
        </p>
        <p className="muted">
          {brand && <span lang="cs">{brand}, </span>}
          {formatKcal(per100.kcal)} kcal per 100 g or ml
        </p>
      </div>

      <NumberField
        label="Amount in g or ml"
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

      <dl className="nutrients preview" data-testid="preview">
        <div>
          <dt>Energy</dt>
          <dd>{preview ? `${formatKcal(preview.kcal)} kcal` : "–"}</dd>
        </div>
        {MACROS.map((macro) => (
          <div key={macro}>
            <dt>{MACRO_LABELS[macro]}</dt>
            <dd>{preview ? formatGrams(preview[macro]) : "–"}</dd>
          </div>
        ))}
      </dl>

      <button type="submit" className="primary" disabled={saving}>
        Save
      </button>
      {children}
    </form>
  );
}
