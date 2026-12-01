import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { devices, expect, test } from "@playwright/test";
import { measureVisit, mobileNetwork } from "./measure";

const output = resolve("docs/evidence");

// Keep the two measurement profiles from competing for the same machine.
test.describe.configure({ mode: "serial" });

test("capture synthetic screens and repeatable local production measurements", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  if (!baseURL) throw new Error("Local Playwright server is required.");
  await mkdir(output, { recursive: true });
  const sampleDate = "2026-12-01T16:00:00.000Z";
  for (const size of ["desktop", "mobile"] as const) {
    const context = await browser.newContext({
      ...(size === "mobile"
        ? devices["Pixel 7"]
        : { viewport: { width: 1440, height: 1000 } }),
      baseURL,
      deviceScaleFactor: 1,
      colorScheme: "light",
      timezoneId: "America/Los_Angeles",
      locale: "en-US",
    });
    try {
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(sampleDate));
      for (const [name, path] of [
        ["landing", "/"],
        ["demo", "/demo"],
      ] as const) {
        await page.goto(path, { waitUntil: "networkidle" });
        if (path === "/demo") {
          await expect(
            page.locator('a[href^="#entry/"]').first(),
          ).toBeVisible();
        }
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: resolve(output, `${name}-${size}.jpg`),
          quality: 90,
        });
      }
      if (size === "mobile") {
        await page
          .getByRole("button", { name: /begin daily reflection/i })
          .click();
        await expect(
          page.getByRole("textbox", { name: /title/i }),
        ).toBeVisible();
        await page.screenshot({
          path: resolve(output, "reflection-mobile.jpg"),
          quality: 90,
        });
        await page.emulateMedia({
          colorScheme: "dark",
          reducedMotion: "reduce",
        });
        await page.goto("/demo#breathing");
        await expect(
          page.getByRole("button", { name: "Start breathing" }),
        ).toBeVisible();
        await page.screenshot({
          path: resolve(output, "breathing-mobile-dark.jpg"),
          quality: 90,
        });
      }
    } finally {
      await context.close();
    }
  }
  const interactive = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 1000 },
  });
  try {
    const times = [];
    for (let i = 0; i < 5; i++) {
      await interactive.goto("/demo#today");
      const begin = interactive.getByRole("button", {
        name: /begin daily reflection/i,
      });
      await expect(begin).toBeVisible();
      await begin.evaluate((button) => {
        performance.clearMeasures("open-editor");
        button.addEventListener(
          "click",
          () => {
            const start = performance.now();
            const observer = new MutationObserver(() => {
              if (!document.querySelector("textarea")) return;
              observer.disconnect();
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  performance.measure("open-editor", {
                    start,
                    end: performance.now(),
                  });
                }),
              );
            });
            observer.observe(document.body, { subtree: true, childList: true });
          },
          { once: true, capture: true },
        );
      });
      await begin.click();
      await interactive.waitForFunction(
        () => performance.getEntriesByName("open-editor").length > 0,
      );
      times.push(
        await interactive.evaluate(() =>
          Math.round(performance.getEntriesByName("open-editor")[0].duration),
        ),
      );
    }
    await writeFile(
      resolve(output, "demo-interaction.json"),
      `${JSON.stringify({ samplesMs: times }, null, 2)}\n`,
    );
  } finally {
    await interactive.close();
  }
  const runs = process.env.MILLIO_LEGACY_PORT
    ? [
        {
          name: "legacy-landing",
          url: new URL(
            "/",
            `http://127.0.0.1:${Number(process.env.MILLIO_LEGACY_PORT)}`,
          ).href,
        },
      ]
    : [
        { name: "modern-landing", url: `${baseURL}/` },
        { name: "modern-demo", url: `${baseURL}/demo` },
      ];
  for (const run of runs) {
    const samples = [];
    for (let n = 0; n < 5; n++)
      samples.push(await measureVisit(browser, run.url));
    const result = {
      date: new Date().toISOString(),
      browser: browser.version(),
      viewport: "1440x1000",
      route: new URL(run.url).pathname,
      samples,
    };
    await writeFile(
      resolve(output, `${run.name}.json`),
      `${JSON.stringify(result, null, 2)}\n`,
    );
  }
});

test("sample cold mobile visits on a restricted connection", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  if (!baseURL) throw new Error("A local browser server is required.");
  await mkdir(output, { recursive: true });
  const routes = [];
  for (const path of ["/", "/demo"]) {
    const samples = [];
    for (let i = 0; i < 3; i++) {
      samples.push(
        await measureVisit(browser, new URL(path, baseURL).href, true),
      );
    }
    routes.push({ path, samples });
  }
  await writeFile(
    resolve(output, "throttled-mobile.json"),
    `${JSON.stringify(
      {
        date: new Date().toISOString(),
        browser: browser.version(),
        viewport: devices["Pixel 7"].viewport,
        network: mobileNetwork,
        routes,
      },
      null,
      2,
    )}\n`,
  );
});
