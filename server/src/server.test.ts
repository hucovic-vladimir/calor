import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakePhone } from "../../src/habits/fake-phone.ts";
import { encryptPush, toBase64Url } from "../../src/habits/push-encryption.ts";
import { isDeviceId, readDevice, toMinute, type Device } from "./device.ts";
import { createPush, rawPublicKey, type PushResult } from "./push.ts";
import { saveNewest, sendDue, type Store } from "./send.ts";

const NOW = new Date("2026-12-29T20:00:00Z");
const MINUTE = toMinute(NOW);
const ENDPOINT = "https://web.push.apple.com/QOxW";
const device = (reminders: Device["reminders"], sentAt = 1000): Device => ({
  endpoint: ENDPOINT,
  messages: ["YQ", "Yg", "Yw"],
  reminders,
  sentAt,
});

/** Behaves like the storage in Azure, including its version check. */
function memoryStore(initial: Record<string, Device>) {
  let version = 0;
  const saved = new Map(Object.entries(initial).map(([id, value]) => [id, { value, version: String(version++), changedAt: NOW }]));
  const store: Store = {
    list: async () => [...saved].map(([id, { value, changedAt }]) => ({ id, next: value.reminders[0]?.[0] ?? null, changedAt })),
    async read(id) {
      const found = saved.get(id);
      return found ? { device: structuredClone(found.value), version: found.version } : null;
    },
    async write(id, value, expected) {
      if ((saved.get(id)?.version ?? null) !== expected) return false;
      saved.set(id, { value, version: String(version++), changedAt: NOW });
      return true;
    },
    remove: async (id) => void saved.delete(id),
  };
  return { store, get: (id: string) => saved.get(id)?.value };
}

describe("sendDue", () => {
  const recorder = (...results: PushResult[]) => {
    const sent: string[] = [];
    const push = async (_endpoint: string, message: string): Promise<PushResult> => {
      sent.push(message);
      return results.shift() ?? "sent";
    };
    return { sent, push };
  };

  it("sends what's due once, and keeps the rest", async () => {
    const { store, get } = memoryStore({ a: device([[MINUTE, 1], [MINUTE + 1, 2]]), b: device([[MINUTE + 5, 0]]) });
    const { sent, push } = recorder();
    expect(await sendDue(store, push, NOW)).toMatchObject({ sent: 1, failed: 0, removed: 0, problems: [] });
    expect(sent).toEqual(["Yg"]);
    expect(get("a")!.reminders).toEqual([[MINUTE + 1, 2]]);
    await sendDue(store, push, NOW);
    expect(sent).toEqual(["Yg"]);
    await sendDue(store, push, new Date(NOW.getTime() + 60_000));
    expect(sent).toEqual(["Yg", "Yw"]);
  });

  it("catches up after a short outage, but skips what's over 10 minutes late", async () => {
    const { store, get } = memoryStore({ a: device([[MINUTE - 11, 0], [MINUTE - 10, 1], [MINUTE - 1, 2]]) });
    const { sent, push } = recorder();
    await sendDue(store, push, NOW);
    expect(sent).toEqual(["Yg", "Yw"]);
    expect(get("a")!.reminders).toEqual([]);
  });

  it("forgets a phone that is gone, at once", async () => {
    const { store, get } = memoryStore({ a: device([[MINUTE, 0], [MINUTE, 1], [MINUTE + 9, 2]]) });
    const { sent, push } = recorder("gone");
    expect(await sendDue(store, push, NOW)).toMatchObject({ sent: 0, removed: 1 });
    expect(sent).toHaveLength(1);
    expect(get("a")).toBeUndefined();
  });

  it("tries again after a failure, and gives up after three times", async () => {
    const { store } = memoryStore({ a: device([[MINUTE, 0]]) });
    const second = recorder("failed", "sent");
    expect(await sendDue(store, second.push, NOW, [0, 0])).toMatchObject({ sent: 1, failed: 0 });
    const other = memoryStore({ a: device([[MINUTE, 0]]) });
    const never = recorder("failed", "failed", "failed", "failed");
    expect(await sendDue(other.store, never.push, NOW, [0, 0])).toMatchObject({ sent: 0, failed: 1 });
    expect(never.sent).toHaveLength(3);
    const refused = recorder("refused");
    expect(await sendDue(memoryStore({ a: device([[MINUTE, 0]]) }).store, refused.push, NOW, [0, 0])).toMatchObject({ failed: 1 });
    expect(refused.sent).toHaveLength(1);
  });

  it("sends nothing old if the phone sends a new list at the same moment", async () => {
    const { store, get } = memoryStore({ a: device([[MINUTE, 0]]) });
    const { sent, push } = recorder();
    const fresh = device([[MINUTE + 60, 1]], 2000);
    const read = store.read;
    store.read = async (id) => {
      const found = await read(id);
      await saveNewest({ ...store, read }, id, fresh);
      return found;
    };
    await sendDue(store, push, NOW);
    expect(sent).toEqual([]);
    expect(get("a")).toEqual(fresh);
  });

  it("keeps an empty list for 30 days", async () => {
    const { store, get } = memoryStore({ a: device([]) });
    const { push } = recorder();
    await sendDue(store, push, new Date(NOW.getTime() + 29 * 86_400_000));
    expect(get("a")).toBeDefined();
    await sendDue(store, push, new Date(NOW.getTime() + 30 * 86_400_000));
    expect(get("a")).toBeUndefined();
  });

  it("doesn't let one phone's problem stop the others", async () => {
    const { store } = memoryStore({ bad: device([[MINUTE, 7]]), good: device([[MINUTE, 0]]) });
    const read = store.read;
    store.read = (id) => (id === "bad" ? Promise.reject(new Error("Storage")) : read(id));
    const { sent, push } = recorder();
    expect((await sendDue(store, push, NOW)).problems).toHaveLength(1);
    expect(sent).toEqual(["YQ"]);
  });
});

describe("saveNewest", () => {
  const list = (minute: number, sentAt: number) => device([[minute, 0]], sentAt);

  it("keeps the newest list, in whatever order they arrive", async () => {
    const { store, get } = memoryStore({});
    await Promise.all([3000, 1000, 5000, 2000, 4000].map((sentAt) => saveNewest(store, "a", list(MINUTE + sentAt, sentAt))));
    expect(get("a")!.sentAt).toBe(5000);
  });

  it("accepts a list from a phone whose clock was set back", async () => {
    const { store, get } = memoryStore({ a: list(MINUTE, 86_400_000) });
    await saveNewest(store, "a", list(MINUTE + 1, 1000));
    expect(get("a")!.sentAt).toBe(1000);
  });
});

describe("what a phone may send", () => {
  const read = (change: object) => readDevice(JSON.stringify({ ...device([[MINUTE + 1, 0]]), ...change }), NOW);

  it("accepts a normal list, sorts it, and keeps only known fields", () => {
    expect(read({ reminders: [[MINUTE + 9, 1], [MINUTE + 1, 0]], name: "x" })).toEqual(device([[MINUTE + 1, 0], [MINUTE + 9, 1]]));
    for (const endpoint of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-am3p.notify.windows.com/w/?token=abc",
    ]) {
      expect(read({ endpoint }), endpoint).not.toBeNull();
    }
  });

  it("only sends to notification services", () => {
    for (const endpoint of [
      "http://web.push.apple.com/a",
      "https://example.com/a",
      "https://web.push.apple.com.example.com/a",
      "https://evilpush.apple.com/a",
      "https://web.push.apple.com:8443/a",
      "https://user@web.push.apple.com/a",
      "https://169.254.169.254/metadata",
      "https://fcm.googleapis.com.evil.net/a",
      "nonsense",
      5,
    ]) {
      expect(read({ endpoint }), String(endpoint)).toBeNull();
    }
  });

  it("refuses anything damaged or too big", () => {
    for (const change of [
      { messages: ["not base64!"] },
      { messages: "YQ" },
      { messages: ["a".repeat(6000)] },
      { reminders: [[MINUTE + 1, 3]] },
      { reminders: [[MINUTE + 1, -1]] },
      { reminders: [[MINUTE + 1.5, 0]] },
      { reminders: [[MINUTE + 16 * 24 * 60, 0]] },
      { reminders: [[MINUTE + 1]] },
      { reminders: Array(2001).fill([MINUTE + 1, 0]) },
      { reminders: null },
      { sentAt: "now" },
      { sentAt: undefined },
    ]) {
      expect(read(change), JSON.stringify(change).slice(0, 80)).toBeNull();
    }
    expect(readDevice("", NOW)).toBeNull();
    expect(readDevice("null", NOW)).toBeNull();
  });

  it("needs an id that can't be guessed", () => {
    expect(isDeviceId("0b0d2e9e-5a0e-4a07-8d0c-3f1f3c1e9d11")).toBe(true);
    for (const id of [undefined, "", "short", "../../etc/passwd/aaaaaaaaaaaa", "a".repeat(65)]) expect(isDeviceId(id)).toBe(false);
  });
});

describe("from the phone's encryption to the phone", () => {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const settings = {
    privateKey: privateKey.export({ format: "der", type: "pkcs8" }).toString("base64"),
    contact: "https://example.com",
  };
  afterEach(() => vi.unstubAllGlobals());

  /** Stands in for Apple. Requests to it are sent to a server on this computer. */
  async function notificationService(status = 201) {
    const requests: { headers: Record<string, unknown>; body: Buffer }[] = [];
    const server = createServer(async (request, response) => {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      requests.push({ headers: request.headers, body: Buffer.concat(chunks) });
      response.writeHead(status).end(status === 201 ? "" : '{"reason":"BadJwtToken"}');
    });
    await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
    const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
    const realFetch = fetch;
    vi.stubGlobal("fetch", (_address: string, options: RequestInit) => realFetch(url, options));
    return { requests, stop: () => server.close() };
  }

  it("arrives readable, and signed for that notification service", async () => {
    const phone = await createFakePhone();
    const message = toBase64Url(await encryptPush("Číst: due now", phone.keys));
    const { requests, stop } = await notificationService();
    const sign = createPush(settings);
    const push = (endpoint: string, text: string) => sign(endpoint, text, (problem) => expect.fail(problem));
    const { store } = memoryStore({ a: { ...device([[MINUTE, 0]]), messages: [message] } });
    expect(await sendDue(store, push, NOW)).toMatchObject({ sent: 1 });
    await push(ENDPOINT, message);
    stop();

    const { headers, body } = requests[0]!;
    expect(await phone.read(body)).toBe("Číst: due now");
    expect(headers).toMatchObject({ "content-encoding": "aes128gcm", ttl: "1800", urgency: "high" });
    const [, token, key] = /^vapid t=([^,]+), k=(.+)$/.exec(String(headers.authorization))!;
    expect(key).toBe(rawPublicKey(privateKey));
    const [head, claims, signature] = token!.split(".") as [string, string, string];
    const signed = { key: createPublicKey(privateKey), dsaEncoding: "ieee-p1363" as const };
    expect(verify("sha256", Buffer.from(`${head}.${claims}`), signed, Buffer.from(signature, "base64url"))).toBe(true);
    const { aud, exp, sub } = JSON.parse(Buffer.from(claims, "base64url").toString());
    expect({ aud, sub }).toEqual({ aud: "https://web.push.apple.com", sub: "https://example.com" });
    const hours = exp / 3600 - Date.now() / 3_600_000;
    expect(hours).toBeGreaterThan(1);
    expect(hours).toBeLessThan(24);
    // Apple doesn't want a new token for every message.
    expect(requests[1]!.headers.authorization).toBe(headers.authorization);
  });

  it("reports problems without addresses", async () => {
    const reports: string[] = [];
    const sign = createPush(settings);
    const push = (endpoint: string, text: string) => sign(endpoint, text, (problem) => reports.push(problem));
    for (const [status, result] of [[410, "gone"], [404, "gone"], [403, "refused"], [429, "failed"], [500, "failed"]] as const) {
      const { stop } = await notificationService(status);
      expect(await push(ENDPOINT, "YQ")).toBe(result);
      stop();
      vi.unstubAllGlobals();
    }
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("https://web.push.apple.com/QOxW")));
    expect(await push(ENDPOINT, "YQ")).toBe("failed");
    expect(reports).toHaveLength(4);
    expect(reports[0]).toBe('web.push.apple.com answered 403: {"reason":"BadJwtToken"}');
    expect(reports.join()).not.toContain("QOxW");
  });
});
