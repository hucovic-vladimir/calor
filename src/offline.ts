import { useSyncExternalStore } from "react";
import { registerSW } from "virtual:pwa-register";

const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;

type OfflineState = {
  /** "ready" once the app and the food lists are all stored on the device. */
  status: "unsupported" | "preparing" | "ready";
  /** True after the first download finishes, until the user has been told. */
  justReady: boolean;
  updateAvailable: boolean;
  /** A new version has taken over, in this window or another one, and the page must reload to use it. */
  reloadNeeded: boolean;
};

let state: OfflineState = { status: "unsupported", justReady: false, updateAvailable: false, reloadNeeded: false };
const listeners = new Set<() => void>();

function update(change: Partial<OfflineState>): void {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

let activateUpdate = async () => {};

/** Call once, when the app starts. */
export function startServiceWorker(): void {
  if (!("serviceWorker" in navigator)) return;
  update({ status: "preparing" });
  // A worker only becomes active after storing every file.
  void navigator.serviceWorker.ready.then(() => update({ status: "ready" }));

  activateUpdate = registerSW({
    onOfflineReady: () => update({ status: "ready", justReady: true }),
    onNeedRefresh: () => update({ updateAvailable: true }),
    // By default every open window reloads at once, even one where the user is typing.
    onNeedReload: () => update({ updateAvailable: false, reloadNeeded: true }),
    onRegisteredSW: (_url, registration) => {
      if (registration) checkForUpdates(registration);
    },
  });
}

/** A Home Screen app can stay open for days, so also check when it comes back to the front. */
function checkForUpdates(registration: ServiceWorkerRegistration): void {
  let lastCheck = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - lastCheck < UPDATE_CHECK_INTERVAL) return;
    lastCheck = Date.now();
    registration.update().catch(() => {}); // Offline: the next check will do.
  });
}

export const installUpdate = (): void => void activateUpdate();
export const dismissUpdate = (): void => update({ updateAvailable: false });
export const dismissReady = (): void => update({ justReady: false });

export function useOffline(): OfflineState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
