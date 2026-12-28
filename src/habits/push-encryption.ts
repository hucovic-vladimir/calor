/**
 * Encrypts a notification for one phone, as RFC 8291 describes. The keys come
 * from the phone's own subscription, so nobody in between can read the text.
 */
export type PushKeys = {
  /** The phone's public key. */
  p256dh: Uint8Array<ArrayBuffer>;
  /** A secret shared with the phone. */
  auth: Uint8Array<ArrayBuffer>;
};

const CURVE = { name: "ECDH", namedCurve: "P-256" };
const RECORD_SIZE = 4096;
/** Marks the last part of a message. There's only one. */
const LAST_RECORD = 2;

const bytes = (text: string) => new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>;

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

async function derive(salt: BufferSource, secret: BufferSource, info: BufferSource, length: number) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

const newKeyPair = () => crypto.subtle.generateKey(CURVE, false, ["deriveBits"]) as Promise<CryptoKeyPair>;

/** `salt` and `sender` are only given in tests. They have to be new for every message. */
export async function encryptPush(
  text: string,
  { p256dh, auth }: PushKeys,
  salt = crypto.getRandomValues(new Uint8Array(16)),
  sender?: CryptoKeyPair,
): Promise<Uint8Array<ArrayBuffer>> {
  const { publicKey, privateKey } = sender ?? (await newKeyPair());
  const senderKey = new Uint8Array(await crypto.subtle.exportKey("raw", publicKey));
  const receiver = await crypto.subtle.importKey("raw", p256dh, CURVE, false, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: receiver }, privateKey, 256);
  const secret = await derive(auth, shared, join(bytes("WebPush: info\0"), p256dh, senderKey), 32);
  const contentKey = await derive(salt, secret, bytes("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await derive(salt, secret, bytes("Content-Encoding: nonce\0"), 12);

  const key = await crypto.subtle.importKey("raw", contentKey, "AES-GCM", false, ["encrypt"]);
  const content = join(bytes(text), Uint8Array.of(LAST_RECORD));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, content));

  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, RECORD_SIZE);
  return join(salt, recordSize, Uint8Array.of(senderKey.length), senderKey, encrypted);
}

export function toBase64Url(data: Uint8Array): string {
  const binary = Array.from(data, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
