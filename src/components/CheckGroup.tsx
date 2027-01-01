import { useId } from "react";

type Props<T> = {
  label: string;
  /** For a group whose heading is already on screen. */
  hideLabel?: boolean;
  hint?: string;
  options: readonly { value: T; label: string }[];
  values: readonly T[];
  onChange: (values: T[]) => void;
  /** More than this can't be chosen. */
  max?: number;
  /** Side by side, for short options. */
  columns?: boolean;
};

/** A labelled group of options, where several can be chosen. */
export function CheckGroup<T extends string>(props: Props<T>) {
  const { label, hideLabel = false, hint, options, values, onChange, max = Infinity, columns = false } = props;
  const hintId = useId();
  return (
    <fieldset className="choice" aria-describedby={hint && hintId}>
      <legend className={hideLabel ? "visually-hidden" : undefined}>{label}</legend>
      {hint && (
        <p id={hintId} className="muted">
          {hint}
        </p>
      )}
      <div className={columns ? "options columns" : "options"}>
        {options.map((option) => {
          const checked = values.includes(option.value);
          return (
            <label key={option.value}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && values.length >= max}
                onChange={() => onChange(checked ? values.filter((value) => value !== option.value) : [...values, option.value])}
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
