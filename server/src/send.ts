import { toMinute, type Device } from "./device.ts";
import type { PushResult } from "./push.ts";

/** After an outage, older reminders are left out. */
const MAX_LATE_MINUTES = 10;
/** Lists with nothing left to send belong to phones where the app isn't opened any more. */
const KEEP_EMPTY_DAYS = 30;
const RETRY_DELAYS_MS = [1000, 4000];

export type StoredDevice = {
  id: string;
  /** The minute of the next reminder. null if there are none left. */
  next: number | null;
  changedAt: Date;
};

export type Store = {
  list: () => Promise<StoredDevice[]>;
  /** `version` identifies what was read. null if it was deleted in the meantime. */
  read: (id: string) => Promise<{ device: Device; version: string } | null>;
  /** Returns false if there's another list than `version` by now. null means there must be none. */
  write: (id: string, device: Device, version: string | null) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
};

type Push = (endpoint: string, message: string) => Promise<PushResult>;

/** Lists sent shortly after each other can arrive in the wrong order. A bigger gap means the phone's clock was changed. */
const MAX_REORDERED_MS = 5 * 60_000;
const MAX_TRIES = 10;

/** Replaces the phone's list, unless a newer one has already arrived. */
export async function saveNewest(store: Store, id: string, device: Device): Promise<void> {
  for (let tries = 0; tries < MAX_TRIES; tries++) {
    const stored = await store.read(id);
    const ahead = stored ? stored.device.sentAt - device.sentAt : 0;
    if (ahead > 0 && ahead < MAX_REORDERED_MS) return;
    if (await store.write(id, device, stored?.version ?? null)) return;
  }
  throw new Error("The list couldn't be saved");
}

/** Sends everything that's due. Runs every minute. */
export async function sendDue(store: Store, push: Push, now: Date, delays = RETRY_DELAYS_MS) {
  const counts = { sent: 0, failed: 0, removed: 0 };
  const minute = toMinute(now);

  async function sendTo({ id, next, changedAt }: StoredDevice): Promise<void> {
    if (next === null) {
      if (now.getTime() - changedAt.getTime() < KEEP_EMPTY_DAYS * 86_400_000) return;
      await store.remove(id);
      counts.removed++;
      return;
    }
    if (next > minute) return;
    const stored = await store.read(id);
    if (!stored) return;
    const { device, version } = stored;
    const due = device.reminders.filter(([at]) => at <= minute && at >= minute - MAX_LATE_MINUTES);
    // Crossed off before sending: if something breaks, one reminder too few is better than one every minute.
    const crossedOff = await store.write(id, { ...device, reminders: device.reminders.filter(([at]) => at > minute) }, version);
    if (!crossedOff) return; // The new list is looked at in the next minute.

    for (const [, message] of due) {
      const result = await pushWithRetries(device.endpoint, device.messages[message]!);
      if (result === "gone") {
        await store.remove(id);
        counts.removed++;
        return;
      }
      counts[result === "sent" ? "sent" : "failed"]++;
    }
  }

  async function pushWithRetries(endpoint: string, message: string): Promise<PushResult> {
    let result = await push(endpoint, message);
    for (const delay of delays) {
      if (result !== "failed") break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      result = await push(endpoint, message);
    }
    return result;
  }

  // One phone's problem must not keep the others from getting theirs.
  const results = await Promise.allSettled((await store.list()).map(sendTo));
  const problems = results.flatMap((result) => (result.status === "rejected" ? [result.reason as unknown] : []));
  return { ...counts, problems };
}
