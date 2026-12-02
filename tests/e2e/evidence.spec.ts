import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { measureVisit, mobileNetwork } from "./measure";
import { choice, choose, forward, rate, writeAnswer } from "./ritual";

const output = resolve(process.env.MILLIO_EVIDENCE_DIR ?? "docs/evidence");
const screens = resolve(output, "restored");
test.describe.configure({ mode: "serial" });

test("capture matching desktop and narrow-phone scenes with a fixed local journal date", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  await mkdir(screens, { recursive: true });
  const geometry: {
    size: string;
    scene: string;
    parts: Record<
      string,
      {
        x: number;
        y: number;
        width: number;
        height: number;
        font: string;
        fontSize: string;
        color: string;
      }
    >;
  }[] = [];
  for (const size of ["desktop", "mobile"] as const) {
    const viewport =
      size === "desktop"
        ? { width: 1440, height: 900 }
        : { width: 390, height: 844 };
    const context = await browser.newContext({
      baseURL,
      viewport,
      locale: "en-US",
      timezoneId: "America/Los_Angeles",
      deviceScaleFactor: 1,
    });
    try {
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date("2023-08-20T18:08:00Z"));
      const capture = async (name: string) => {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(160);
        await page.screenshot({
          path: resolve(screens, `${size}-${name}.png`),
        });
        const parts = await page.evaluate(() => {
          const selectors = [
            ".book-page",
            ".base-content",
            "h1",
            ".page-indicator-container",
            ".selection",
            ".nav-bar",
            ".right-arrow",
            ".left-arrow",
          ];
          return Object.fromEntries(
            selectors.flatMap((selector) => {
              const el = document.querySelector(selector);
              if (!el) return [];
              const { x, y, width, height } = el.getBoundingClientRect();
              const css = getComputedStyle(el);
              return [
                [
                  selector,
                  {
                    x: Math.round(x),
                    y: Math.round(y),
                    width: Math.round(width),
                    height: Math.round(height),
                    font: css.fontFamily,
                    fontSize: css.fontSize,
                    color: css.color,
                  },
                ],
              ];
            }),
          );
        });
        geometry.push({ size, scene: name, parts });
      };
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(
        page.getByRole("img", { name: "Millio’s eye" }),
      ).toBeVisible();
      await capture("landing-eye-only");
      const continueToLogin = page.getByRole("button", {
        name: "Continue to sign in",
      });
      await expect(continueToLogin).toHaveCSS("opacity", "1");
      await capture("landing-eye");
      await continueToLogin.click();
      await expect(page.getByRole("heading", { name: "login" })).toBeVisible();
      await capture("login");
      await page.getByRole("link", { name: "sign up" }).click();
      await expect(page.getByRole("heading", { name: "signup" })).toBeVisible();
      await capture("signup");
      await page.goto("/demo");
      await expect(
        page.getByRole("link", { name: /morning preparation/ }),
      ).toBeVisible();
      await page.evaluate(async () => {
        await Promise.all(
          Array.from(document.querySelectorAll("video"), async (video) => {
            if (video.readyState < 1 && !video.error)
              await Promise.race([
                new Promise<void>((resolve) =>
                  video.addEventListener("loadedmetadata", () => resolve(), {
                    once: true,
                  }),
                ),
                new Promise<void>((resolve) => setTimeout(resolve, 1000)),
              ]);
            video.pause();
            if (video.readyState > 0) video.currentTime = 0.12;
          }),
        );
      });
      await capture("home");
      await forward(page);
      await capture("mood");
      await forward(page);
      await expect(page.locator('a[href^="#entry/"]').first()).toBeVisible();
      await capture("journey");
      await page.goto("/demo#you");
      await capture("you");
      await choice(page, "mute").click();
      await capture("you-muted");
      await choice(page, "unmute").click();
      await page.getByRole("link", { name: "about", exact: true }).click();
      await expect(page.getByRole("heading", { name: "about." })).toBeVisible();
      await capture("about");
      await page.goto("/demo#morning/check-in");
      await capture("morning-01-sleep");
      await rate(page, 4);
      await capture("morning-02-motivation");
      await rate(page, 3);
      await capture("morning-03-focus");
      await choose(page, "nature");
      await capture("morning-04-writing");
      await writeAnswer(page, "Take the quiet path by the garden.");
      await capture("morning-05-gratitude");
      await writeAnswer(page, "A cup of tea shared with a friend.");
      await capture("morning-06-complete");
      await forward(page);
      await page.locator('a[href^="#entry/"]').first().click();
      await capture("morning-detail");
      await page.getByRole("link", { name: "edit", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: /how was your sleep/i }),
      ).toBeVisible();
      await capture("morning-edit");
      await page.locator('button[data-page-turn="left"]').click();
      await page.getByRole("button", { name: "delete", exact: true }).click();
      await capture("confirm-delete");
      await page.goto("/demo#evening/check-in");
      await capture("evening-01-rest");
      await rate(page, 4);
      await capture("evening-02-stress");
      await rate(page, 2);
      await capture("evening-03-productivity");
      await rate(page, 3);
      await capture("evening-04-feelings");
      await choose(page, "calm");
      await capture("evening-05-topics");
      await choose(page, "nature");
      await capture("evening-06-summary");
      await writeAnswer(page, "The afternoon light moved across the table.");
      await capture("evening-07-writing");
      await writeAnswer(page, "I noticed the garden on the way home.");
      await capture("evening-08-complete");
      await page.goto("/demo#mood/check-in");
      await capture("mood-01-rating");
      await rate(page, 4);
      await capture("mood-02-feelings");
      await choose(page, "calm");
      await capture("mood-03-influence");
      await choose(page, "nature");
      await capture("mood-04-writing");
      await writeAnswer(page, "The breeze made my walk feel unhurried.");
      await capture("mood-05-response");
      await forward(page);
      await capture("mood-06-gratitude");
      await writeAnswer(page, "It felt good to slow down.");
      await capture("mood-07-complete");
      await forward(page);
      await capture("mood-08-breathing-invitation");
      await choice(page, "yes").click();
      await expect(
        page.getByRole("heading", { name: "breathe." }),
      ).toBeVisible();
      await capture("breathing-settings");
      await choice(page, "1 min").click();
      await page
        .getByRole("button", { name: /copper-plated aluminium/ })
        .click();
      await capture("breathing-bowl-easter-egg");
      await choice(page, "none").click();
      await forward(page);
      await expect(
        page.getByRole("heading", { name: "get comfortable" }),
      ).toBeVisible();
      await capture("breathing-active");
      await expect(
        page.getByRole("heading", { name: "inhale", exact: true }),
      ).toBeVisible({ timeout: 8_000 });
      await capture("breathing-inhale");
      for (const stage of ["hold", "exhale"]) {
        await expect(
          page.getByRole("heading", { name: stage, exact: true }),
        ).toBeVisible({ timeout: 8_000 });
        await capture(`breathing-${stage}`);
      }
      // At least one breath must be completed before saving an early finish.
      await page.waitForTimeout(10_000);
      await page.mouse.move(25, 35);
      await choice(page, "finish earlier").click();
      await expect(
        page.getByRole("heading", { name: "good job!" }),
      ).toBeVisible();
      await capture("breathing-complete");
    } finally {
      await context.close();
    }
  }
  await writeFile(
    resolve(output, "restored-geometry.json"),
    `${JSON.stringify(geometry, null, 2)}\n`,
  );
});

test("sample cold production page loads on desktop and a constrained mobile connection", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  if (!baseURL) throw new Error("A local browser server is required.");
  for (const [name, path] of [
    ["modern-landing", "/"],
    ["modern-demo", "/demo"],
  ] as const) {
    const samples = [];
    for (let n = 0; n < 5; n++)
      samples.push(await measureVisit(browser, new URL(path, baseURL).href));
    await writeFile(
      resolve(output, `${name}.json`),
      `${JSON.stringify({ date: new Date().toISOString(), browser: browser.version(), viewport: "1440x1000", route: path, samples }, null, 2)}\n`,
    );
  }
  const routes = [];
  for (const path of ["/", "/demo"]) {
    const samples = [];
    for (let n = 0; n < 3; n++)
      samples.push(
        await measureVisit(browser, new URL(path, baseURL).href, true),
      );
    routes.push({ path, samples });
  }
  await writeFile(
    resolve(output, "throttled-mobile.json"),
    `${JSON.stringify({ date: new Date().toISOString(), browser: browser.version(), viewport: { width: 412, height: 839 }, network: mobileNetwork, routes }, null, 2)}\n`,
  );
});
