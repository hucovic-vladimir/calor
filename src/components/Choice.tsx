import { useId } from "react";

type Option<T> = { value: T; label: string; detail?: string };

type Props<T> = {
  label: string;
  options: readonly Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  error?: string | undefined;
  hint?: string;
  /** Side by side, for short options. */
  columns?: boolean;
};

/** A labelled group of options, where one can be chosen. */
export function Choice<T extends string | number | boolean>(props: Props<T>) {
  const { label, options, value, onChange, error, hint, columns = false } = props;
  const id = useId();
  const [hintId, errorId] = [`${id}-hint`, `${id}-error`];
  return (
    <fieldset
      className="choice"
      aria-describedby={[hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined}
      data-invalid={Boolean(error)}
    >
      <legend>{label}</legend>
      {hint && (
        <p id={hintId} className="muted">
          {hint}
        </p>
      )}
      <div className={columns ? "options columns" : "options"}>
        {options.map((option) => (
          <label key={String(option.value)}>
            <input type="radio" name={id} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>
              {option.label}
              {option.detail && <span className="detail">{option.detail}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
