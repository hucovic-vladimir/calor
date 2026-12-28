import type { PushKeys } from "./push-encryption.ts";

/** For tests only: the phone's side of RFC 8291, which browsers do by themselves. */
const CURVE = { name: "ECDH", namedCurve: "P-256" };
const bytes = (text: string) => new TextEncoder().encode(text);

export type FakePhone = { keys: PushKeys; read: (message: Uint8Array) => Promise<string> };

export async function createFakePhone(): Promise<FakePhone> {
  const { publicKey, privateKey } = (await crypto.subtle.generateKey(CURVE, true, ["deriveBits"])) as CryptoKeyPair;
  const p256dh = new Uint8Array(await crypto.subtle.exportKey("raw", publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return { keys: { p256dh, auth }, read: (message) => decrypt(new Uint8Array(message), privateKey, { p256dh, auth }) };
}

async function decrypt(message: Uint8Array<ArrayBuffer>, privateKey: CryptoKey, { p256dh, auth }: PushKeys): Promise<string> {
  const [salt, senderKey, encrypted] = [message.slice(0, 16), message.slice(21, 86), message.slice(86)];
  const sender = await crypto.subtle.importKey("raw", senderKey, CURVE, false, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: sender }, privateKey, 256);
  const derive = async (from: BufferSource, secret: BufferSource, info: Uint8Array<ArrayBuffer>, length: number) => {
    const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
    return crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: from, info }, key, length * 8);
  };
  const secret = await derive(auth, shared, new Uint8Array([...bytes("WebPush: info\0"), ...p256dh, ...senderKey]), 32);
  const contentKey = await derive(salt, secret, bytes("Content-Encoding: aes128gcm\0"), 16);
  const iv = await derive(salt, secret, bytes("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", contentKey, "AES-GCM", false, ["decrypt"]);
  const content = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, encrypted));
  if (content.at(-1) !== 2) throw new Error("The end of the message is missing");
  return new TextDecoder().decode(content.slice(0, -1));
}

