/** What a phone sends, and all the server knows about it. Times are in minutes since 1970. */
export type Device = {
  /** The phone's address at its notification service. */
  endpoint: string;
  /** Encrypted on the phone, in base64url. Only the phone can read them. */
  messages: string[];
  /** When to send which message, as [minute, index]. Sorted by time. */
  reminders: [minute: number, message: number][];
  /** When the phone sent the list, in milliseconds. */
  sentAt: number;
};

export const MAX_BODY_BYTES = 100_000;
const MAX_REMINDERS = 2000;
const MAX_MESSAGES = 1000;
/** The notification services accept 4 KB. */
const MAX_MESSAGE_LENGTH = Math.ceil((4096 * 4) / 3);
const MAX_DAYS_AHEAD = 15;

/** Without this list, anyone could make the server send requests to any address. */
const PUSH_HOSTS = [
  /\.push\.apple\.com$/,
  /^(fcm|jmt17)\.googleapis\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
];

/** The id is the only thing that protects a device's list, so it has to be impossible to guess. */
export const isDeviceId = (id: string | undefined): id is string => id !== undefined && /^[\w-]{22,64}$/.test(id);

export const toMinute = (time: Date): number => Math.floor(time.getTime() / 60_000);

/** Only known fields are kept. Returns null if anything is wrong. */
export function readDevice(body: string, now: Date): Device | null {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { endpoint, messages, reminders, sentAt } = value as Record<string, unknown>;
  if (typeof endpoint !== "string" || !isPushEndpoint(endpoint)) return null;
  if (typeof sentAt !== "number" || !Number.isInteger(sentAt)) return null;
  if (!Array.isArray(messages) || messages.length > MAX_MESSAGES || !messages.every(isMessage)) return null;
  const latest = toMinute(now) + MAX_DAYS_AHEAD * 24 * 60;
  const isReminder = (item: unknown): item is [number, number] =>
    Array.isArray(item) &&
    item.length === 2 &&
    item.every((part) => Number.isInteger(part) && part >= 0) &&
    item[0] <= latest &&
    item[1] < messages.length;
  if (!Array.isArray(reminders) || reminders.length > MAX_REMINDERS || !reminders.every(isReminder)) return null;
  return { endpoint, messages, reminders: reminders.sort((a, b) => a[0] - b[0]), sentAt };
}

const isMessage = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_MESSAGE_LENGTH && /^[\w-]+$/.test(value);

function isPushEndpoint(text: string): boolean {
  if (text.length > 2000 || !URL.canParse(text)) return false;
  const { protocol, hostname, port, username, password } = new URL(text);
  return protocol === "https:" && port === "" && !username && !password && PUSH_HOSTS.some((host) => host.test(hostname));
}
