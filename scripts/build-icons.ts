/**
 * Renders public/icons/icon.svg to the PNG sizes that phones need.
 *
 *   npm run build:icons
 *
 * Only needed after editing the SVG. Uses the Playwright browser from the tests.
 */
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const SIZES = { "apple-touch-icon": 180, "icon-192": 192, "icon-512": 512 };

const svg = readFileSync("public/icons/icon.svg", "utf8");
const browser = await chromium.launch();
for (const [name, size] of Object.entries(SIZES)) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body { margin: 0 } svg { display: block; width: 100vw }</style>${svg}`);
  await page.screenshot({ path: `public/icons/${name}.png` });
  await page.close();
}
await browser.close();
console.log(`Wrote ${Object.keys(SIZES).length} icons to public/icons/`);
