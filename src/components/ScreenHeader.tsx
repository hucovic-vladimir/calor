import { goBack } from "../router.ts";
import { Icon } from "./Icon.tsx";

export function ScreenHeader({ title, detail, back }: { title: string; detail?: string | null; back: string }) {
  return (
    <header className="screen-header">
      <button type="button" className="icon-button" aria-label="Back" onClick={() => goBack(back)}>
        <Icon name="back" />
      </button>
      <h1>
        {title}
        {detail && <span className="detail">{detail}</span>}
      </h1>
    </header>
  );
}
