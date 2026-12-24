import { useId, useState, type FormEvent, type ReactNode } from "react";
import { formatGrams, formatKcal, parseAmount } from "../numbers.ts";
import { MACRO_LABELS, MACROS, nutrientsFor } from "../nutrition.ts";
import type { Nutrients } from "../types.ts";

type Props = {
  name: string;
  brand: string | null;
  per100: Nutrients;
  initialAmount: number;
  submitLabel: string;
  onSubmit: (amount: number) => Promise<void>;
  children?: ReactNode;
};

/** Amount field with a live preview, used for new entries and for editing. */
export function AmountForm({ name, brand, per100, initialAmount, submitLabel, onSubmit, children }: Props) {
  const [text, setText] = useState(String(initialAmount));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputId = useId();
  const errorId = useId();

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
    <form className="amount-form" onSubmit={submit} noValidate>
      <div className="food-title">
        <p className="food-name" lang="cs">
          {name}
        </p>
        <p className="muted">
          {brand && <span lang="cs">{brand}, </span>}
          {formatKcal(per100.kcal)} kcal per 100 g or ml
        </p>
      </div>

      <label htmlFor={inputId}>Amount in g or ml</label>
      <input
        id={inputId}
        className="amount-input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        autoFocus
        value={text}
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          setText(event.currentTarget.value);
          setError(null);
        }}
      />
      {error && (
        <p id={errorId} className="error" role="alert">
          {error}
        </p>
      )}

      <dl className="nutrients" data-testid="preview">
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
        {submitLabel}
      </button>
      {children}
    </form>
  );
}
