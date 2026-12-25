import { dismissInstallNote, useInstallNoteDismissed } from "../storage/index.ts";

/** True in a browser on an iPhone or iPad, false in the Home Screen app. */
function isIosBrowser(): boolean {
  const { userAgent } = navigator;
  return /iPhone|iPad|iPod/.test(userAgent) && (navigator as { standalone?: boolean }).standalone === false;
}

/** The Home Screen app has its own storage, so anything logged in Safari would stay behind. */
export function InstallNote() {
  const dismissed = useInstallNoteDismissed();
  if (dismissed !== false || !isIosBrowser()) return null;
  return (
    <aside className="card" aria-label="Install Calor">
      <p>
        <strong>Add Calor to your Home Screen before you start logging.</strong> The Home Screen app keeps its own data, so
        foods logged here won't appear there.
      </p>
      <p>Tap Share in Safari, then “Add to Home Screen”.</p>
      <button type="button" className="secondary" onClick={() => void dismissInstallNote()}>
        Dismiss
      </button>
    </aside>
  );
}
