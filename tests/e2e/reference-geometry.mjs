// Compare stable viewport geometry separately from the moving media and rotating prompts.
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const origin = new URL(
  process.env.MILLIO_REFERENCE_URL ?? "http://127.0.0.1:3803",
);
if (
  origin.protocol !== "http:" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)
)
  throw new Error("Reference checks require the local synthetic original.");
const output = resolve("docs/evidence/reference-geometry.json");
const records = [];
const browser = await chromium.launch();
try {
  for (const size of ["desktop", "mobile"]) {
    const context = await browser.newContext({
      viewport:
        size === "desktop"
          ? { width: 1440, height: 900 }
          : { width: 390, height: 844 },
      timezoneId: "America/Los_Angeles",
      locale: "en-US",
    });
    try {
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date("2023-08-20T18:08:00Z"));
      await page.goto(new URL("/login", origin).href, {
        waitUntil: "networkidle",
      });
      await page.request.get(new URL("/api/csrf/restore", origin).href);
      await page.getByRole("button", { name: "demo user" }).click();
      await page.waitForURL("**/home");
      for (const [scene, path] of [
        ["home", "/home"],
        ["mood", "/mood"],
        ["journey", "/journey"],
        ["morning-01-sleep", "/morning/check-in"],
        ["mood-01-rating", "/mood/check-in"],
        ["breathing-settings", "/breathe"],
      ]) {
        console.log(size, scene);
        await page.goto(new URL(path, origin).href, {
          waitUntil: "networkidle",
        });
        await page.locator("h1").first().waitFor({ timeout: 5000 });
        await page.evaluate(() => document.fonts.ready);
        const parts = await page.evaluate(() => {
          const items = {};
          for (const selector of [
            ".base-content",
            "h1",
            ".nav-bar",
            ".right-arrow",
            ".left-arrow",
          ]) {
            const element = document.querySelector(selector);
            if (!element) continue;
            const { x, y, width, height } = element.getBoundingClientRect();
            const css = getComputedStyle(element);
            items[selector] = {
              x: Math.round(x),
              y: Math.round(y),
              width: Math.round(width),
              height: Math.round(height),
              font: css.fontFamily,
              fontSize: css.fontSize,
              color: css.color,
            };
          }
          return items;
        });
        records.push({ size, scene, parts });
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
await mkdir(resolve("docs/evidence"), { recursive: true });
await writeFile(output, `${JSON.stringify(records, null, 2)}\n`);
