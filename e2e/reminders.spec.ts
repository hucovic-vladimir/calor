import { expect, test, type Page } from "@playwright/test";
import { createFakePhone, type FakePhone } from "../src/habits/fake-phone.ts";
import { fromBase64Url, toBase64Url } from "../src/habits/push-encryption.ts";
import { startServer } from "./server.ts";

/**
 * Neither test browser can receive real notifications, so the browser's part is
 * replaced here. The rest is real: planning, encryption and what is sent.
 */
test.use({ serviceWorkers: "allow" });

const SERVER = "https://calor-reminders.azurewebsites.net/api/reminders/*";
const ENDPOINT = "https://web.push.apple.com/fake";
const DAY = "2026-12-28"; // A Monday.

type Sent = { method: string; id: string; reminders: { time: string; title: string; body: string }[] };

let site: Awaited<ReturnType<typeof startServer>>;
test.beforeEach(async () => void (site = await startServer()));
test.afterEach(() => site.stop());

async function fakeNotifications(page: Page, phone: FakePhone, answer: NotificationPermission) {
  const keys = { p256dh: toBase64Url(phone.keys.p256dh), auth: toBase64Url(phone.keys.auth) };
  await page.addInitScript(
    ({ keys, answer, endpoint }) => {
      const read = (text: string) =>
        Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (character) => character.charCodeAt(0)).buffer;
      const saved = (name: string) => localStorage.getItem(`fake-${name}`);
      const subscription = {
        endpoint,
        options: { applicationServerKey: null },
        getKey: (name: "p256dh" | "auth") => read(keys[name]),
        unsubscribe: async () => (localStorage.removeItem("fake-subscribed"), true),
      };
      const pushManager = {
        getSubscription: async () => (saved("subscribed") ? subscription : null),
        subscribe: async () => (localStorage.setItem("fake-subscribed", "yes"), subscription),
      };
      Object.defineProperty(ServiceWorkerRegistration.prototype, "pushManager", { get: () => pushManager });
      class FakeNotification {
        static get permission() {
          return saved("permission") ?? "default";
        }
        static async requestPermission() {
          // Like an iPhone, which only asks directly after a tap.
          if (!navigator.userActivation.isActive) throw new Error("No tap");
          localStorage.setItem("fake-permission", answer);
          return answer;
        }
      }
      Object.assign(window, { Notification: FakeNotification, PushManager: class {} });
    },
    { keys, answer, endpoint: ENDPOINT },
  );
}

/** Stands in for the server. Returns what it was sent, already decrypted. */
async function fakeServer(page: Page, phone: FakePhone) {
  const sent: Sent[] = [];
  const state = { online: true };
  await page.route(SERVER, async (route) => {
    const request = route.request();
    if (!state.online) return route.abort();
    if (request.method() === "OPTIONS") return route.fallback();
    const body = request.postDataJSON();
    const texts = await Promise.all(
      (body?.messages ?? []).map(async (message: string) => JSON.parse(await phone.read(fromBase64Url(message)))),
    );
    if (body) expect(body.endpoint).toBe(ENDPOINT);
    sent.push({
      method: request.method(),
      id: request.url().split("/").at(-1)!,
      reminders: (body?.reminders ?? []).map(([minute, index]: [number, number]) => {
        const { web_push, notification } = texts[index];
        expect(web_push).toBe(8030);
        expect(notification.navigate).toBe(`${site.url}/habits`);
        const time = new Date(minute * 60_000).toLocaleString("sv-SE", { timeZone: "Europe/Prague" }).slice(0, 16);
        return { time, title: notification.title, body: notification.body };
      }),
    });
    await route.fulfill({ status: 204, headers: { "access-control-allow-origin": site.url } });
  });
  return { sent, state, today: () => sent.at(-1)!.reminders.filter(({ time }) => time.startsWith(DAY)) };
}

async function open(page: Page, answer: NotificationPermission = "granted") {
  const phone = await createFakePhone();
  await fakeNotifications(page, phone, answer);
  const server = await fakeServer(page, phone);
  await page.clock.setFixedTime(new Date(`${DAY}T19:00:00+01:00`));
  await page.goto(`${site.url}/habits`);
  await expect(page.getByText("Ready to use offline")).toBeVisible();
  return server;
}

async function addHabit(page: Page, name: string, time: string) {
  await page.getByRole("button", { name: "Add habit" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Do it by").fill(time);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("checkbox", { name })).toBeVisible();
}

const card = (page: Page) => page.getByRole("complementary", { name: "Reminders" });
const settings = (page: Page) => page.getByRole("navigation").getByRole("button", { name: "Settings" }).click();

test("reminders follow what's still to do", async ({ page }) => {
  const { sent, today } = await open(page);
  await addHabit(page, "Stretch", "");
  // Nothing to remind about without a time.
  await expect(card(page)).toBeHidden();
  await addHabit(page, "Číst", "21:30");
  await card(page).getByRole("button", { name: "Turn on reminders" }).click();
  await expect(card(page)).toBeHidden();
  await expect.poll(() => sent.length).toBe(1);
  expect(today()).toEqual([
    { time: `${DAY} 20:30`, title: "Číst", body: "Due at 21:30, in 1 hour" },
    { time: `${DAY} 21:30`, title: "Číst", body: "Due now, at 21:30" },
    { time: `${DAY} 22:30`, title: "Číst", body: "Not checked off yet. It was due at 21:30." },
    { time: `${DAY} 23:30`, title: "Číst", body: "Not checked off yet. It was due at 21:30." },
  ]);
  // Four a day, up to 19:00 on the 14th day.
  expect(sent[0]!.reminders).toHaveLength(56);

  await page.getByRole("checkbox", { name: "Číst" }).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(today()).toEqual([]);
  expect(sent[1]!.reminders).toHaveLength(52);
  expect(sent[1]!.id).toBe(sent[0]!.id);
  await page.getByRole("checkbox", { name: "Číst" }).click();
  await expect.poll(() => sent.length).toBe(3);
  expect(today()).toHaveLength(4);
});

test("each habit has its own reminder settings", async ({ page }) => {
  const { sent, today } = await open(page);
  await page.getByRole("button", { name: "Add habit" }).click();
  await page.getByLabel("Name").fill("Číst");
  await page.getByRole("button", { name: "Advanced" }).click();
  await expect(page.getByText("They need a time. Set one on the Habit tab.")).toBeVisible();
  await page.getByRole("button", { name: "Habit", exact: true }).click();
  await page.getByLabel("Do it by").fill("20:00");
  await expect(page.getByText("Reminders 1 hour before, at the time, then every hour until it's done.")).toBeVisible();
  await page.getByRole("button", { name: "Advanced" }).click();
  await page.getByLabel("Before the time").selectOption("10 min");
  await page.getByLabel("At the time").selectOption("Off");
  await page.getByLabel("Again if not done").selectOption("Every 45 min");
  await page.getByLabel("Stop repeating").selectOption("After 3 times");
  await page.getByRole("button", { name: "Habit", exact: true }).click();
  await expect(page.getByText("Reminders 10 minutes before, then every 45 minutes, 3 times.")).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await card(page).getByRole("button", { name: "Turn on reminders" }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(today().map(({ time }) => time.slice(-5))).toEqual(["19:50", "20:45", "21:30", "22:15"]);

  // Saved, and can be switched off completely.
  await page.getByRole("button", { name: "Open Číst" }).click();
  await page.getByRole("button", { name: "Edit habit" }).click();
  await page.getByRole("button", { name: "Advanced" }).click();
  await expect(page.getByLabel("Again if not done")).toHaveValue("3");
  await page.getByLabel("Before the time").selectOption("Off");
  await page.getByLabel("Again if not done").selectOption("Off");
  await expect(page.getByLabel("Stop repeating")).toBeHidden();
  await page.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => sent.at(-1)!.reminders).toEqual([]);
});

test("a test reminder can be sent, and turning off deletes everything", async ({ page }) => {
  const { sent } = await open(page);
  await settings(page);
  await page.getByRole("button", { name: "Turn on reminders" }).click();
  await expect(page.getByTestId("reminder-status")).toHaveText("On. Open the app at least once a week, or reminders can stop.");
  await page.getByRole("button", { name: "Send a test" }).click();
  await expect(page.getByText("The test should arrive at 19:01, or a minute later.")).toBeVisible();
  expect(sent.at(-1)!.reminders).toEqual([
    { time: `${DAY} 19:01`, title: "Test reminder", body: "Reminders work on this device." },
  ]);

  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByRole("button", { name: "Turn on reminders" })).toBeVisible();
  await expect.poll(() => sent.at(-1)).toEqual({ method: "DELETE", id: sent[0]!.id, reminders: [] });
  expect(await page.evaluate(() => localStorage.getItem("fake-subscribed"))).toBeNull();
  const count = sent.length;
  await page.reload();
  await expect(page.getByRole("button", { name: "Turn on reminders" })).toBeVisible();
  expect(sent).toHaveLength(count);
});

test("says so when reminders can't be updated, and tries again", async ({ page }) => {
  const { sent, state, today } = await open(page);
  await addHabit(page, "Číst", "21:30");
  await card(page).getByRole("button", { name: "Turn on reminders" }).click();
  await expect.poll(() => sent.length).toBe(1);
  state.online = false;
  await page.getByRole("checkbox", { name: "Číst" }).click();
  await expect(page.getByText("Your last changes couldn't be sent, so reminders can still come")).toBeVisible();
  // Checking off still works.
  await expect(page.getByRole("checkbox", { name: "Číst" })).toBeChecked();
  state.online = true;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("Your last changes couldn't be sent")).toBeHidden();
  await expect.poll(() => sent.length).toBe(2);
  expect(today()).toEqual([]);
});

test("explains what to do if notifications are blocked", async ({ page }) => {
  const { sent } = await open(page, "denied");
  await addHabit(page, "Číst", "21:30");
  await card(page).getByRole("button", { name: "Turn on reminders" }).click();
  await expect(card(page).getByRole("alert")).toContainText("Allow them for Calor in this device's settings");
  await card(page).getByRole("button", { name: "Not now" }).click();
  await expect(card(page)).toBeHidden();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Číst" })).toBeVisible();
  await expect(card(page)).toBeHidden();
  expect(sent).toEqual([]);
});

test("a tap on a reminder opens the habits, but never closes a form", async ({ page }) => {
  await open(page);
  const tap = () =>
    page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: "open-habits" })));
  await settings(page);
  await tap();
  await expect(page.getByRole("button", { name: "Add habit" })).toBeVisible();
  await page.getByRole("button", { name: "Add habit" }).click();
  await page.getByLabel("Name").fill("Číst");
  await tap();
  await expect(page.getByLabel("Name")).toHaveValue("Číst");
});

test("in Safari on an iPhone, it says that the Home Screen app is needed", async ({ page, isMobile }) => {
  test.skip(!isMobile, "iPhone only");
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { value: false });
    delete (window as any).PushManager;
  });
  await page.goto(`${site.url}/settings`);
  await expect(page.getByText("They only work in the Home Screen app.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Turn on reminders" })).toBeHidden();
});
