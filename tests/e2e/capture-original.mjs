/** Capture the original 1233a84 app, using only its local seeded demo and newly created synthetic accounts.
 * From the modern repo with @playwright/test installed, run: node path/to/capture-original.mjs desktop
 * Optional env: MILLIO_REFERENCE_URL, MILLIO_CAPTURE_DIR, PLAYWRIGHT_CHROMIUM_EXECUTABLE.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { chromium } from "@playwright/test";

const origin = new URL(
  process.env.MILLIO_REFERENCE_URL ?? "http://127.0.0.1:3803",
);
if (
  origin.protocol !== "http:" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)
) {
  throw new Error(
    "Synthetic reference capture requires a loopback HTTP server.",
  );
}
const width = process.argv[2] ?? "desktop";
if (!["mobile", "desktop"].includes(width))
  throw new Error("Choose desktop or mobile.");
const viewport =
  width === "mobile"
    ? { width: 390, height: 844 }
    : { width: 1440, height: 900 };
const utc = "2023-08-20T18:08:00Z";
const output =
  process.env.MILLIO_CAPTURE_DIR ?? join(tmpdir(), "millio-reference-captures");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
});
const shots = [];
let page;
async function openContext() {
  if (page) await page.context().close();
  page = await browser.newPage({
    viewport,
    timezoneId: "America/Los_Angeles",
    locale: "en-US",
  });
  page.setDefaultTimeout(10000);
  await page.clock.setFixedTime(new Date(utc));
}
async function visit(path) {
  await page.goto(new URL(path, origin).href, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
}
async function cap(scene) {
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(output, `${width}-${scene}.png`) });
  shots.push({
    scene,
    path: new URL(page.url()).pathname,
    headings: await page.locator("h1").allTextContents(),
  });
  console.log(width, scene);
}
async function next() {
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(240);
}
async function csrf() {
  await page.request.get(new URL("/api/csrf/restore", origin).href);
}
async function nav(name) {
  await page.getByRole("link", { name, exact: true }).click();
}
async function text(value) {
  const field = page.locator("textarea");
  await field.fill(value);
  await field.press("End");
  // The historical change handler looked at the previous value's length.
  await field.press("Space");
  await field.press("Backspace");
  await field.blur();
}
async function topic(name) {
  await page
    .locator(".origin-option")
    .filter({ hasText: name })
    .locator("svg")
    .first()
    .click();
}
async function rate(n) {
  await page.locator(".selection svg").nth(n).click();
}
async function yes() {
  await page.getByText("yes", { exact: true }).click();
}
async function complete(scene) {
  await page.getByRole("heading", { name: "good job!" }).waitFor();
  await page.waitForTimeout(420);
  await cap(scene);
  await yes();
  await next();
}
async function demo() {
  await openContext();
  await visit("/");
  await page.locator(".eye").waitFor();
  await cap("landing-eye-only");
  await page.waitForTimeout(3100);
  await cap("landing-eye");
  await next();
  await cap("landing-title");
  await next();
  await cap("signup");
  await nav("log in");
  await cap("login");
  await csrf();
  await next();
  await page.getByText("invalid credentials", { exact: true }).waitFor();
  await cap("login-error");
  await page.getByRole("button", { name: "demo user" }).click();
  await page.waitForURL("**/home");
  await page.locator("#check-ins").waitFor();
  await page.evaluate(() => {
    for (const video of document.querySelectorAll("video")) {
      video.pause();
      if (video.readyState > 0) video.currentTime = 0.12;
    }
  });
  await cap("home");
  await next();
  await page.locator(".avg-mood-text").waitFor();
  await cap("mood");
  await next();
  await page.locator("a.entry").first().waitFor();
  await cap("journey");
  for (const [segment, name] of [
    ["morning", "morning"],
    ["evening", "evening"],
    ["mood", "mood"],
    ["breathe", "breathing"],
  ]) {
    await page.locator(`a.entry[href*="/${segment}/"]`).first().click();
    await page.locator(".entry-detail-body-container").waitFor();
    await cap(`${name}-detail`);
    await nav("go back");
    await page.locator("a.entry").first().waitFor();
  }
}
async function signup() {
  await openContext();
  await visit("/");
  await csrf();
  await next();
  await next();
  await page
    .getByPlaceholder("email")
    .pressSequentially(`capture-${randomUUID()}@example.invalid`);
  const password = page.getByPlaceholder("password");
  await password.pressSequentially("syntheticCapture23");
  await password.blur();
  await next();
  const name = page.getByPlaceholder("...");
  await name.waitFor();
  await cap("signup-name");
  await name.pressSequentially("River");
  await name.blur();
  await next();
  await page.locator("#focus-list").waitFor();
  await cap("signup-focus");
  await page.getByText("mood", { exact: true }).click();
  await next();
  await page.waitForURL("**/home");
  await page.locator(".user-menu").click();
  await cap("you");
  await page.getByText("mute", { exact: true }).click();
  await page.getByText("unmute", { exact: true }).waitFor();
  await cap("you-muted");
  await nav("about");
  await cap("about");
  await page.keyboard.press("ArrowLeft");
  await page.waitForURL("**/home");
  await nav("journey");
  await page.getByRole("heading", { name: "begin your journey." }).waitFor();
  await cap("journey-empty");
  await nav("home");
}
async function reflections() {
  await page.locator('a[href="/morning/check-in"]').click();
  await cap("morning-01-sleep");
  await rate(3);
  await next();
  await cap("morning-02-motivation");
  await rate(2);
  await next();
  await cap("morning-03-focus");
  await topic("nature");
  await next();
  await cap("morning-04-writing");
  await text("Take the quiet path by the garden.");
  await next();
  await cap("morning-05-gratitude");
  await text("A cup of tea shared with a friend.");
  await next();
  await complete("morning-06-complete");
  await nav("home");
  await page.locator('a[href="/evening/check-in"]').click();
  await cap("evening-01-rest");
  await rate(3);
  await next();
  await cap("evening-02-stress");
  await rate(1);
  await next();
  await cap("evening-03-productivity");
  await rate(2);
  await next();
  await cap("evening-04-feelings");
  await page.getByText("calm", { exact: true }).click();
  await next();
  await cap("evening-05-topics");
  await topic("nature");
  await next();
  await cap("evening-06-summary");
  await text("The afternoon light moved across the table.");
  await next();
  await cap("evening-07-writing");
  await text("I noticed the garden on the way home.");
  await next();
  await complete("evening-08-complete");
  await nav("mood");
  await page.locator('a[href="/mood/check-in"]').click();
  await cap("mood-01-rating");
  await rate(3);
  await next();
  await cap("mood-02-feelings");
  await page.getByText("calm", { exact: true }).click();
  await next();
  await cap("mood-03-influence");
  await topic("nature");
  await next();
  await cap("mood-04-writing");
  await text("The breeze made my walk feel unhurried.");
  await next();
  await cap("mood-05-response");
  await next();
  await cap("mood-06-gratitude");
  await text("It felt good to slow down.");
  await next();
  await cap("mood-07-complete");
  await next();
  await cap("mood-08-breathing-invitation");
  await yes();
}
async function breathe() {
  await page.waitForURL("**/breathe");
  await cap("breathing-settings");
  await page.getByText("1 min", { exact: true }).click();
  await page.locator(".chimes .pointer").nth(2).click();
  await page.locator(".space-holder").waitFor();
  await cap("breathing-bowl-easter-egg");
  await page.locator(".chimes .pointer").first().click();
  await next();
  await page.waitForURL("**/breathe/now");
  await cap("breathing-active");
  for (const stage of ["inhale", "hold", "exhale"]) {
    await page
      .getByRole("heading", { name: stage, exact: true })
      .waitFor({ timeout: 6500 });
    await cap(`breathing-${stage}`);
  }
  await page.waitForTimeout(9800);
  await page.locator("#base").click({ position: { x: 20, y: 20 } });
  await page.getByRole("button", { name: "finish earlier" }).click();
  await page.getByText("good job!", { exact: true }).waitFor();
  await cap("breathing-complete");
  await next();
  await page.waitForURL("**/journey");
}
async function review() {
  await page.locator('a.entry[href*="/morning/"]').first().click();
  await page.locator(".entry-detail-body-container").waitFor();
  await nav("edit");
  await page.locator(".selection").waitFor();
  await cap("morning-edit");
  await next();
  await next();
  await next();
  await text("A new thought after another walk.");
  await next();
  await next();
  await page.getByText("good job!", { exact: true }).waitFor();
  await next();
  await page.locator(".entry-detail-body-container").waitFor();
  await page.getByRole("button", { name: "delete", exact: true }).click();
  await page.locator("#confirm-delete").waitFor();
  await cap("confirm-delete");
  await page.locator("#confirm-delete .yes-no-option").last().click();
  await page.waitForURL("**/journey");
  await visit("/");
  await page.getByText("go home", { exact: true }).waitFor();
  await cap("signed-in-landing");
  await page.getByText("logout", { exact: true }).click();
  await page.locator(".eye").waitFor();
  await visit("/reference-missing");
  await cap("not-found");
}
try {
  await demo();
  await signup();
  await reflections();
  await breathe();
  await review();
  console.log("Completed original interactive capture.", shots.length);
} finally {
  await writeFile(
    join(output, `${width}-manifest.json`),
    JSON.stringify(
      {
        viewport,
        utc,
        locale: "en-US",
        timeZone: "America/Los_Angeles",
        shots,
      },
      null,
      2,
    ),
  );
  await browser.close();
}
