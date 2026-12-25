import { useEffect, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  actions?: { label: string; onClick: () => void }[];
  /** Hides the toast after this many seconds. */
  seconds?: number;
  onTimeout?: () => void;
};

/** A short message above the tab bar. Show it inside an element with role="status". */
export function Toast({ children, actions = [], seconds, onTimeout }: Props) {
  useEffect(() => {
    if (seconds === undefined || !onTimeout) return;
    const timer = setTimeout(onTimeout, seconds * 1000);
    return () => clearTimeout(timer);
  }, [seconds, onTimeout]);

  return (
    <div className="toast">
      <span>{children}</span>
      {actions.length > 0 && (
        <span className="toast-actions">
          {actions.map(({ label, onClick }) => (
            <button key={label} type="button" onClick={onClick}>
              {label}
            </button>
          ))}
        </span>
      )}
    </div>
  );
}
