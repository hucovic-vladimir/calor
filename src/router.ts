import { useSyncExternalStore } from "react";

/**
 * A minimal router on the History API, so the browser's back gesture works.
 * Each history entry stores how many steps it is above a tab screen (Food,
 * Habits, Workouts, History or Settings), so that saving can close everything opened from it.
 */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

const stepsAboveTab = (): number => (history.state as { steps?: number } | null)?.steps ?? 0;

function push(path: string, steps: number): void {
  history.pushState({ steps }, "", path);
  window.scrollTo(0, 0);
  notify();
}

/** Opens a tab screen. */
export function openTab(path: string): void {
  push(path, 0);
}

/** Opens a screen on top of the current one. */
export function openScreen(path: string): void {
  push(path, stepsAboveTab() + 1);
}

export function replaceScreen(path: string): void {
  history.replaceState({ steps: stepsAboveTab() }, "", path);
  notify();
}

/** Goes back one step, or to `fallback` if the app was opened on this screen. */
export function goBack(fallback: string): void {
  if (stepsAboveTab() > 0) history.back();
  else replaceScreen(fallback);
}

/** Closes everything above the tab screen it was opened from. */
export function closeToTab(fallback: string): void {
  const steps = stepsAboveTab();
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

type Screen =
  | "/"
  | "/add"
  | "/scan"
  | "/entry"
  | "/food"
  | "/weight"
  | "/habits"
  | "/habit"
  | "/habit-form"
  | "/history"
  | "/settings"
  | "/my-foods"
  | "/goal-plan"
  | "/workouts"
  | "/workout-plan"
  | "/planned-workout"
  | "/add-workout"
  | "/workout"
  | "/cardio"
  | "/exercise"
  | "/exercises";

/** Builds an app address, leaving out parameters that are null. */
export function path(screen: Screen, params: Record<string, string | null> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== null) search.set(key, value);
  const query = search.toString();
  return query ? `${screen}?${query}` : screen;
}
