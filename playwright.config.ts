import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

/** Runs against the production build. WebKit is the closest match to iPhone Safari. */
export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: `http://localhost:${PORT}`,
    timezoneId: "Europe/Prague",
    locale: "cs-CZ",
    trace: "retain-on-failure",
    // Off by default, because a service worker would answer requests that tests replace.
    serviceWorkers: "block",
  },
  projects: [
    { name: "iphone", use: devices["iPhone 15"] },
    { name: "desktop", use: devices["Desktop Chrome"] },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
});
