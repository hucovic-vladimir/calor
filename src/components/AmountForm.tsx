import { useState, type FormEvent, type ReactNode } from "react";
import { formatGrams, formatKcal, parseAmount } from "../numbers.ts";
import { MACRO_LABELS, MACROS, nutrientsFor } from "../nutrition.ts";
import type { Food, Portion } from "../types.ts";
import { NumberField } from "./Field.tsx";
import { Photo } from "./Photo.tsx";

type Props = {
  food: Omit<Food, "ref">;
  initialAmount: number;
  onSubmit: (amount: number) => Promise<void>;
  children?: ReactNode;
};

const isSameSize = (a: Portion, b: Portion): boolean => a.kind === b.kind && a.name === b.name;

/** Amount field with a live preview, used for new entries and for editing. */
export function AmountForm({ food, initialAmount, onSubmit, children }: Props) {
  const { name, brand, per100, photo, unit, portions = [], origin } = food;
  const [text, setText] = useState(String(initialAmount));
  /** The size button used last. Tapping it again adds one more. */
  const [chosen, setChosen] = useState<{ portion: Portion; count: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const amount = parseAmount(text);
  const preview = amount === null ? null : nutrientsFor(per100, amount);

  function choose(portion: Portion) {
    const count = chosen && isSameSize(chosen.portion, portion) ? chosen.count + 1 : 1;
    setChosen({ portion, count });
    setText(String(Math.round(count * portion.amount * 10) / 10));
    setError(null);
  }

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
        <Photo photo={photo} size="large" />
        <div>
          <p className="food-name" lang="cs">
            {name}
          </p>
          <p className="muted">
            {brand && <span lang="cs">{brand}, </span>}
            {formatKcal(per100.kcal)} kcal per 100 {unit ?? "g or ml"}
          </p>
          {origin && (
            <p className="muted" lang="cs">
              {origin}
            </p>
          )}
        </div>
      </div>

      <NumberField
        label={`Amount in ${unit ?? "g or ml"}`}
        className="amount-input"
        autoFocus
        value={text}
        error={error}
        onFocus={(event) => event.currentTarget.select()}
        onValueChange={(value) => {
          setText(value);
          setChosen(null);
          setError(null);
        }}
      />

      {unit && portions.length > 0 && (
        <div className="portions" role="group" aria-label="Common amounts">
          {portions.map((portion) => {
            const count = chosen && isSameSize(chosen.portion, portion) ? chosen.count : null;
            const total = Math.round((count ?? 1) * portion.amount * 10) / 10;
            return (
              <button
                key={portion.name ?? portion.kind}
                type="button"
                aria-pressed={count !== null}
                onClick={() => choose(portion)}
              >
                {portion.name ? (
                  <>
                    {(count ?? 1) > 1 && `${count} × `}
                    <span lang="cs">{portion.name}</span>
                  </>
                ) : (
                  `${count ?? 1} ${portion.kind}${(count ?? 1) > 1 ? "s" : ""}`
                )}{" "}
                ({total.toLocaleString("en-GB")} {unit})
              </button>
            );
          })}
        </div>
      )}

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
