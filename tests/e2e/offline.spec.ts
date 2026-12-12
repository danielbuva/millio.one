import { expect, test } from "@playwright/test";
import { finishMorning, morningWriting } from "./ritual";

test("the public demo shell restores offline, completes a ritual and keeps private routes out of Cache Storage", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Uses Chromium service-worker offline emulation.",
  );
  await page.goto("/demo");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  await expect
    .poll(() => page.evaluate(async () => Boolean(await caches.match("/demo"))))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("link", { name: /morning preparation/i }).click();
  await morningWriting(page);
  await finishMorning(page, "Written at the overlook.");
  await page.locator('a[href^="#entry/"]').first().click();
  await expect(
    page.getByText("Written at the overlook.", { exact: true }),
  ).toBeVisible();
  const saved = page.url();
  // No visit to these screens was needed before going offline.
  await page.getByRole("link", { name: "you", exact: true }).click();
  await page.getByRole("link", { name: "preferences" }).click();
  await expect(
    page.getByRole("heading", { name: "preferences." }),
  ).toBeVisible();
  await page.goto("/demo#breathe");
  await expect(page.getByRole("heading", { name: "breathe." })).toBeVisible();
  for (const screen of [
    "write", "sit", "insights", "calendar", "letters", "search", "memories",
    "year", "bookmarks",
  ]) {
    await page.goto(`/demo#${screen}`);
    await expect(
      page.getByRole("heading", {
        name: screen === "year" ? "year in reflection." : `${screen}.`,
        exact: true,
      }),
    ).toBeVisible();
  }
  await page.goto("/journal");
  await expect(page.getByRole("heading", { name: /offline/i })).toBeVisible();
  await page.goto(saved);
  await expect(
    page.getByText("Written at the overlook.", { exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(
    page.getByText("Written at the overlook.", { exact: true }),
  ).toBeVisible();
  await page.goto("/journal");
  await expect(page).toHaveURL(/\/sign-in/);
  const paths = await page.evaluate(async () => {
    const all = await Promise.all(
      (await caches.keys()).map(async (key) => (await caches.open(key)).keys()),
    );
    return all.flat().map((r) => new URL(r.url).pathname);
  });
  expect(paths).toContain("/demo");
  expect(
    paths.filter((path) =>
      /^\/(journal|account|auth|sign-in)(\/|$)/.test(path),
    ),
  ).toEqual([]);
  expect(paths.filter((path) => path.startsWith("/art/"))).toEqual([]);
});

test("the offline installer skips legacy JS and reuses a full media range", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Uses Chromium worker request events.");
  const workerRequests: string[] = [];
  context.on("request", (request) => {
    if (request.serviceWorker() && request.url().endsWith("/original/gong.mp3"))
      workerRequests.push(new URL(request.url()).pathname);
  });
  await page.goto("/demo");
  await expect
    .poll(() =>
      page.evaluate(async () =>
        Boolean(
          navigator.serviceWorker.controller && (await caches.match("/demo")),
        ),
      ),
    )
    .toBe(true);
  const legacy = await page.evaluate(async () => {
    const omitted = document.querySelectorAll<HTMLScriptElement>(
      "script[nomodule][src]",
    );
    return Promise.all(
      [...omitted].map(async (script) => !!(await caches.match(script.src))),
    );
  });
  expect(legacy).not.toContain(true);
  const path = "/original/gong.mp3";
  const play = (range: string) =>
    page.evaluate(
      async ({ path, range }) => {
        const response = await fetch(path, { headers: { Range: range } });
        const buffer = new Uint8Array(await response.arrayBuffer());
        return {
          status: response.status,
          length: buffer.length,
          first: [...buffer.slice(0, 9)],
          range: response.headers.get("Content-Range"),
          etag: response.headers.get("ETag"),
          modified: response.headers.get("Last-Modified"),
        };
      },
      { path, range },
    );
  const probe = await play("bytes=4096-4104");
  expect(probe.status).toBe(206);
  expect(probe.length).toBe(9);
  expect(probe.range).toMatch(/^bytes 4096-4104\/\d+$/);
  expect(probe.etag).toBeTruthy();
  expect(probe.modified).toBeTruthy();
  expect(
    await page.evaluate(async (name) => !!(await caches.match(name)), path),
  ).toBe(false);
  expect(workerRequests).toEqual([path]);
  workerRequests.length = 0;
  const original = await play("bytes=0-");
  expect(original.status).toBe(206);
  await expect
    .poll(() =>
      page.evaluate(async (name) => (await caches.match(name))?.status, path),
    )
    .toBe(200);
  expect(workerRequests).toEqual([path]);
  await context.setOffline(true);
  expect(await play("bytes=4096-4104")).toEqual(probe);
  expect(await play("bytes=0-8")).toEqual({
    status: 206,
    length: 9,
    first: original.first,
    range: `bytes 0-8/${original.length}`,
    etag: original.etag,
    modified: original.modified,
  });
  expect((await play("bytes=-12")).length).toBe(12);
  expect((await play(`bytes=${original.length}-`)).status).toBe(416);
  await context.setOffline(false);
});
