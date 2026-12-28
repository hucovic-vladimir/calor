import { createPrivateKey, createPublicKey, sign, type KeyObject } from "node:crypto";

/** A late reminder is worse than none, so a phone that is off for longer doesn't get it. */
const KEEP_SECONDS = 30 * 60;
const TOKEN_HOURS = 12;
const TIMEOUT_MS = 10_000;

/**
 * "gone" means the phone turned notifications off or no longer has the app.
 * "refused" means trying again won't help, and "failed" that it might.
 */
export type PushResult = "sent" | "gone" | "refused" | "failed";

export type PushOptions = {
  /** A P-256 key in PKCS #8, as base64. */
  privateKey: string;
  /** An address where the notification services can find out who sends this. */
  contact: string;
};

/** Sends messages that are already encrypted, signed as RFC 8292 asks. */
export function createPush({ privateKey, contact }: PushOptions) {
  const key = createPrivateKey({ key: Buffer.from(privateKey, "base64"), format: "der", type: "pkcs8" });
  const publicKey = rawPublicKey(key);
  // Apple asks not to make new tokens more than once an hour.
  const tokens = new Map<string, { token: string; expires: number }>();

  function tokenFor(audience: string): string {
    const now = Math.floor(Date.now() / 1000);
    const known = tokens.get(audience);
    if (known && known.expires - now > 3600) return known.token;
    const expires = now + TOKEN_HOURS * 3600;
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const content = `${encode({ typ: "JWT", alg: "ES256" })}.${encode({ aud: audience, exp: expires, sub: contact })}`;
    const signature = sign("sha256", Buffer.from(content), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
    const token = `${content}.${signature}`;
    tokens.set(audience, { token, expires });
    return token;
  }

  return async function push(endpoint: string, message: string, report: (problem: string) => void): Promise<PushResult> {
    const { origin, hostname } = new URL(endpoint);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          authorization: `vapid t=${tokenFor(origin)}, k=${publicKey}`,
          "content-encoding": "aes128gcm",
          "content-type": "application/octet-stream",
          ttl: String(KEEP_SECONDS),
          urgency: "high",
        },
        body: Buffer.from(message, "base64url"),
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return "sent";
      if (response.status === 404 || response.status === 410) return "gone";
      report(`${hostname} answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
      if (response.status < 500 && response.status !== 429) return "refused";
    } catch (problem) {
      report(`${hostname} couldn't be reached: ${problem instanceof Error ? problem.name : "unknown"}`);
    }
    return "failed";
  };
}

/** The uncompressed point, in base64url. The app subscribes with the same value. */
export function rawPublicKey(key: KeyObject): string {
  const { x, y } = createPublicKey(key).export({ format: "jwk" });
  return Buffer.concat([Buffer.from([4]), Buffer.from(x!, "base64url"), Buffer.from(y!, "base64url")]).toString("base64url");
}
