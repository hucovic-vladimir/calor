import { useSyncExternalStore } from "react";

/**
 * A minimal router on the History API, so the browser's back gesture works.
 * Each history entry stores how many steps it is above the Today screen.
 */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

const stepsAboveToday = (): number => (history.state as { steps?: number } | null)?.steps ?? 0;

export function openScreen(path: string): void {
  history.pushState({ steps: stepsAboveToday() + 1 }, "", path);
  window.scrollTo(0, 0);
  notify();
}

export function replaceScreen(path: string): void {
  history.replaceState({ steps: stepsAboveToday() }, "", path);
  notify();
}

/** Goes back one step, or to `fallback` if the app was opened on this screen. */
export function goBack(fallback: string): void {
  if (stepsAboveToday() > 0) history.back();
  else replaceScreen(fallback);
}

/** Closes everything above the Today screen. */
export function goToToday(fallback: string): void {
  const steps = stepsAboveToday();
  if (steps > 0) history.go(-steps);
  else replaceScreen(fallback);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

export function useLocation(): URL {
  return new URL(useSyncExternalStore(subscribe, () => window.location.href));
}

/** Builds an app address, leaving out parameters that are null. */
export function path(screen: "/" | "/add" | "/entry", params: Record<string, string | null> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== null) search.set(key, value);
  const query = search.toString();
  return query ? `${screen}?${query}` : screen;
}
