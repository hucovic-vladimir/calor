import { useId, type ComponentProps } from "react";

type Props = Omit<ComponentProps<"input">, "onChange" | "id"> & {
  label: string;
  error?: string | null | undefined;
  onValueChange: (value: string) => void;
};

/** A labelled text field with its error message. */
export function Field({ label, error, onValueChange, ...input }: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        type="text"
        autoComplete="off"
        {...input}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onValueChange(event.currentTarget.value)}
      />
      {error && (
        <p id={errorId} className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

type SelectProps<T> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A labelled list to choose from. Phones show it as a wheel or a menu. */
export function SelectField<T>({ label, options, value, onChange }: SelectProps<T>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={options.findIndex((option) => option.value === value)}
        onChange={(event) => onChange(options[Number(event.currentTarget.value)]!.value)}
      >
        {options.map((option, index) => (
          <option key={index} value={index}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** A field for numbers. Opens the number keyboard, with a decimal comma or point. */
export function NumberField(props: Props) {
  return <Field inputMode="decimal" {...props} />;
}
