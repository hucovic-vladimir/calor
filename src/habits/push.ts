import type { HabitRecords } from "../storage/index.ts";
import { indexChecks } from "./habits.ts";
import { encryptPush, fromBase64Url, toBase64Url, type PushKeys } from "./push-encryption.ts";
import { planReminders, type Reminder } from "./reminders.ts";

/**
 * Notifications for habits. An iPhone web app can't schedule any itself, so a
 * small server sends them at the right time. It gets the times and the
 * encrypted texts, but can't read them. The code is in server/.
 */
const SERVER_URL = "https://calor-reminders.azurewebsites.net/api/reminders";
/** Belongs to the key that the server signs with. */
const SERVER_KEY = "BNMmtT9JTzwTaqzE8Tm2sJUNOR_xgyl8mSiXb_4WzxQ4DH5STXYhdyF7ByVaqGbJTAuzH36VRIOF1v_rqxESgts";
/** Browsers don't allow more than 64 KB for a request that may outlive the page. */
const MAX_BODY_LENGTH = 60_000;
/** The server doesn't take more. */
const MAX_REMINDERS = 2000;

export type PushSupport =
  | "supported"
  /** On an iPhone, only the Home Screen app can have notifications. */
  | "install"
  | "unsupported";

export function pushSupport(): PushSupport {
  if ("PushManager" in window && "Notification" in window && "serviceWorker" in navigator) return "supported";
  return (navigator as { standalone?: boolean }).standalone === false ? "install" : "unsupported";
}

/** The user's answer to the browser's own question. */
export const pushPermission = (): NotificationPermission => ("Notification" in window ? Notification.permission : "denied");

/** Asks for permission and returns whether it was given. Call it directly from a tap, or iPhones won't ask. */
export async function askForPush(): Promise<boolean> {
  if ((await Notification.requestPermission()) !== "granted") return false;
  await subscribe();
  return true;
}

async function subscribe(): Promise<PushSubscription> {
  const { pushManager } = await navigator.serviceWorker.ready;
  const existing = await pushManager.getSubscription();
  if (existing) {
    const key = existing.options.applicationServerKey;
    if (!key || toBase64Url(new Uint8Array(key)) === SERVER_KEY) return existing;
    await existing.unsubscribe();
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromBase64Url(SERVER_KEY) });
}

/** Replaces the list on the server. Throws if that didn't work. */
export async function sendReminders(device: string, reminders: Reminder[], signal: AbortSignal): Promise<void> {
  const subscription = await subscribe();
  const keys = { p256dh: new Uint8Array(subscription.getKey("p256dh")!), auth: new Uint8Array(subscription.getKey("auth")!) };
  const response = await fetch(`${SERVER_URL}/${device}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: await writeBody(subscription.endpoint, reminders, keys),
    // Finishes even if the user leaves the page right after checking off a habit.
    keepalive: true,
    signal,
  });
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
}

/** Leaves out the latest reminders if there are too many. */
async function writeBody(endpoint: string, reminders: Reminder[], keys: PushKeys): Promise<string> {
  const sentAt = Date.now();
  const encrypted = new Map<string, Promise<string>>();
  const encrypt = (text: string) => {
    const known = encrypted.get(text) ?? encryptPush(text, keys).then(toBase64Url);
    encrypted.set(text, known);
    return known;
  };
  for (let count = Math.min(reminders.length, MAX_REMINDERS); ; count = Math.floor(count * 0.8)) {
    const included = reminders.slice(0, count);
    const texts = [...new Set(included.map(notificationText))];
    const indexes = new Map(texts.map((text, index) => [text, index]));
    const body = JSON.stringify({
      endpoint,
      sentAt,
      messages: await Promise.all(texts.map(encrypt)),
      reminders: included.map((reminder) => [reminder.at.getTime() / 60_000, indexes.get(notificationText(reminder))]),
    });
    if (body.length <= MAX_BODY_LENGTH || count === 0) return body;
  }
}

/** The format that iPhones show by themselves. For other browsers, public/push-worker.js reads it. */
const notificationText = ({ title, body }: Reminder): string =>
  JSON.stringify({ web_push: 8030, notification: { title, body, navigate: `${window.location.origin}/habits` } });

/** Stops the notifications, also if the server can't be reached: it deletes the list once the phone's address stops working. */
export async function stopPush(device: string): Promise<void> {
  const deleted = fetch(`${SERVER_URL}/${device}`, { method: "DELETE", keepalive: true });
  const { pushManager } = await navigator.serviceWorker.ready;
  await Promise.allSettled([deleted, pushManager.getSubscription().then((subscription) => subscription?.unsubscribe())]);
}

/** The app shows what's still to do, so old notifications only get in the way. */
export async function clearNotifications(): Promise<void> {
  const registration = await navigator.serviceWorker?.getRegistration();
  const shown = await registration?.getNotifications?.();
  for (const notification of shown ?? []) notification.close();
}

export const remindersFor = ({ habits, checks }: HabitRecords, now = new Date()): Reminder[] =>
  planReminders(habits, indexChecks(checks), now);

/** For the next full minute that the server can still make. */
export const testReminder = (now = new Date()): Reminder => ({
  at: new Date(Math.ceil((now.getTime() + 10_000) / 60_000) * 60_000),
  title: "Test reminder",
  body: "Reminders work on this device.",
});
