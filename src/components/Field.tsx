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

/** A field for numbers. Opens the number keyboard, with a decimal comma or point. */
export function NumberField(props: Props) {
  return <Field inputMode="decimal" {...props} />;
}
