import { useEffect, useSyncExternalStore } from "react";
import { saveReminderDevice, type HabitRecords } from "../storage/index.ts";
import { askForPush, clearNotifications, pushPermission, remindersFor, sendReminders, stopPush, testReminder } from "./push.ts";
import type { Reminder } from "./reminders.ts";

/** The list reaches 14 days ahead, so it doesn't have to be sent every time the app comes to the front. */
const RESEND_AFTER_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 20_000;

type SyncState = {
  /** "blocked" means that notifications were turned off in the phone's settings. */
  status: "idle" | "sending" | "sent" | "failed" | "blocked";
  /** When a test reminder should arrive. */
  testAt: Date | null;
};

let state: SyncState = { status: "idle", testAt: null };
const listeners = new Set<() => void>();

function update(change: Partial<SyncState>): void {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

export function useReminderSync(): SyncState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

let sending = new AbortController();
let sentAt = 0;
let test: Reminder | null = null;

/** Sends the whole list. A newer one replaces one that's still being sent. */
async function send(device: string, records: HabitRecords): Promise<void> {
  sending.abort();
  const controller = (sending = new AbortController());
  const isLatest = () => sending === controller;
  if (pushPermission() !== "granted") return update({ status: "blocked" });
  update({ status: "sending" });
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const now = new Date();
    if (test && test.at <= now) test = null;
    await sendReminders(device, [...(test ? [test] : []), ...remindersFor(records, now)], controller.signal);
    if (!isLatest()) return;
    sentAt = Date.now();
    update({ status: "sent" });
  } catch {
    if (isLatest()) update({ status: "failed" });
  } finally {
    clearTimeout(timer);
  }
}

/** Keeps the server's list in step with the habits, as long as reminders are on. Use it once, in the app. */
export function useKeepRemindersCurrent(device: string | null | undefined, records: HabitRecords | undefined): void {
  useEffect(() => {
    if (!device || !records) return;
    void send(device, records);
    const retry = () => {
      if (document.visibilityState !== "visible") return;
      if (state.status !== "sent" || Date.now() - sentAt > RESEND_AFTER_MS) void send(device, records);
    };
    document.addEventListener("visibilitychange", retry);
    window.addEventListener("online", retry);
    return () => {
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("online", retry);
    };
  }, [device, records]);

  useEffect(() => {
    if (!device) return;
    const clear = () => {
      if (document.visibilityState === "visible") clearNotifications().catch(() => {});
    };
    clear();
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  }, [device]);
}

/** Returns false if the user said no. Call it directly from a tap. */
export async function turnOnReminders(): Promise<boolean> {
  if (!(await askForPush())) return false;
  await saveReminderDevice(crypto.randomUUID());
  return true;
}

export async function turnOffReminders(device: string): Promise<void> {
  sending.abort();
  sending = new AbortController();
  test = null;
  await saveReminderDevice(null);
  update({ status: "idle", testAt: null });
  await stopPush(device);
}

/** Sends the list again, with one reminder for the next minute. */
export async function sendTestReminder(device: string, records: HabitRecords): Promise<void> {
  test = testReminder();
  update({ testAt: null });
  await send(device, records);
  if (state.status === "sent") update({ testAt: test.at });
}
