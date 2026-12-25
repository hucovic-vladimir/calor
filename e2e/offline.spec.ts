import { expect, test, type Page } from "@playwright/test";
import { fakeCamera } from "./camera.ts";
import { logFood } from "./helpers.ts";
import { startServer } from "./server.ts";

test.use({ serviceWorkers: "allow" });

const checkForUpdate = (page: Page) =>
  page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()));

test("after one full load, it opens, searches and logs with no server at all", async ({ page }) => {
  const server = await startServer();
  // Would show anything the content security policy blocks.
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await page.goto(server.url);
  await expect(page.getByText("Ready to use offline")).toBeVisible();
  expect(problems).toEqual([]);
  await server.stop();
  await expect(fetch(server.url)).rejects.toThrow();

  await page.reload();
  await logFood(page, "banan", "Banán", "100");
  await logFood(page, "rohlik tuk", "Rohlík tukový", "100");
  await expect(page.getByTestId("total-kcal")).toHaveText("386 kcal");
  await page.goto(`${server.url}/settings`);
  await expect(page.getByTestId("offline-status")).toContainText("Ready");
  await expect(page.getByTestId("food-list-version")).toBeVisible();
});

test("scans with no server at all", async ({ page }) => {
  const server = await startServer();
  await fakeCamera(page, "8594001021758");
  await page.goto(server.url);
  await expect(page.getByText("Ready to use offline")).toBeVisible();
  await server.stop();
  await page.goto(`${server.url}/scan`);
  await expect(page.getByLabel("Amount in g or ml")).toBeVisible();
});

test("offers a new version, and never reloads a window where something is being entered", async ({ context }) => {
  const server = await startServer();
  const page = await context.newPage();
  await page.goto(server.url);
  await expect(page.getByText("Ready to use offline")).toBeVisible();
  await page.reload();
  const other = await context.newPage();
  await other.goto(server.url);
  await other.getByRole("button", { name: "Add food" }).click();
  await other.getByRole("searchbox").fill("banan");
  await other.getByRole("list", { name: "Results" }).getByRole("button", { name: "Banán" }).first().click();
  await other.getByLabel("Amount in g or ml").fill("77");
  const mark = (target: Page) => target.evaluate(() => void ((window as any).notReloaded = true));
  const marked = (target: Page) => target.evaluate(() => (window as any).notReloaded === true);
  await mark(page);
  await mark(other);

  server.deployNewVersion();
  await checkForUpdate(page);
  await expect(page.getByText("New version available")).toBeVisible();
  // The form comes first: no prompt there.
  await expect(other.getByText("New version available")).toBeHidden();
  expect(await marked(page)).toBe(true);

  await page.getByRole("button", { name: "Update" }).click();
  await expect.poll(() => marked(page).catch(() => true)).toBe(false);
  await expect(page.getByText("New version available")).toBeHidden();

  // The other window has kept what was typed. It reloads after saving.
  await other.waitForTimeout(500);
  expect(await marked(other)).toBe(true);
  await expect(other.getByLabel("Amount in g or ml")).toHaveValue("77");
  await other.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => marked(other).catch(() => true)).toBe(false);
  await expect(other.getByRole("list", { name: "Entries" })).toContainText("77 g");
  await server.stop();
});

test("has what a Home Screen install needs", async ({ page, request }) => {
  await page.goto("/");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Calor", display: "standalone", start_url: "/" });
  const icons = [...manifest.icons.map((icon: { src: string }) => icon.src)];
  icons.push(await page.locator('link[rel="apple-touch-icon"]').getAttribute("href"));
  for (const icon of icons) expect((await request.get(icon)).headers()["content-type"], icon).toBe("image/png");
});

test.describe("in iPhone Safari", () => {
  test.skip(({ isMobile }) => !isMobile, "iPhone only");
  const setStandalone = (page: Page, value: boolean) =>
    page.addInitScript((standalone) => Object.defineProperty(navigator, "standalone", { value: standalone }), value);

  test("asks to install first, until dismissed", async ({ page }) => {
    await setStandalone(page, false);
    await page.goto("/");
    await expect(page.getByText("Add Calor to your Home Screen before you start logging.")).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByText("Add Calor to your Home Screen")).toBeHidden();
    await page.reload();
    await expect(page.getByTestId("total-kcal")).toBeVisible();
    await expect(page.getByText("Add Calor to your Home Screen")).toBeHidden();
  });

  test("says nothing in the Home Screen app", async ({ page }) => {
    await setStandalone(page, true);
    await page.goto("/");
    await expect(page.getByTestId("total-kcal")).toBeVisible();
    await expect(page.getByText("Add Calor to your Home Screen")).toBeHidden();
  });
});
