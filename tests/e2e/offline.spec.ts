import { expect, test } from "@playwright/test";

test("a visited demo can reload and save a new entry offline, without caching private navigation", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Offline service-worker network emulation uses Chromium.",
  );
  await page.goto("/demo");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Begin daily reflection" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          Boolean(await caches.match("/demo")) &&
          Boolean(await caches.match("/art/daybreak.webp")),
      ),
    )
    .toBe(true);
  expect(
    await page.evaluate(async () =>
      Boolean(await caches.match("/art/daybreak-pocket.webp")),
    ),
  ).toBe(false);
  await context.setOffline(true);
  await page.reload();
  // Reflowing to the pocket cover with the network down uses the already
  // warmed public illustration, including after a full document reload.
  await page.setViewportSize({ width: 390, height: 844 });
  const decoded = await page.evaluate(async () => {
    const image = new Image();
    image.src = "/art/daybreak-pocket.webp";
    await image.decode();
    return image.naturalWidth > 0;
  });
  expect(decoded).toBe(true);
  await page.getByRole("button", { name: "Begin daily reflection" }).click();
  await page
    .getByRole("textbox", { name: /Title/ })
    .fill("Written at the overlook");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(
    page.getByRole("link", { name: /Written at the overlook/ }),
  ).toBeVisible();
  await page.goto("/journal");
  await expect(
    page.getByRole("heading", { name: "You’re offline." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open the demo" }).click();
  await page.getByRole("link", { name: /Written at the overlook/ }).click();
  await context.setOffline(false);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Written at the overlook" }),
  ).toBeVisible();

  await page.goto("/journal");
  await expect(page).toHaveURL(/\/sign-in/);
  const cached = await page.evaluate(async () => {
    const entries = await Promise.all(
      (await caches.keys()).map(async (key) => (await caches.open(key)).keys()),
    );
    return entries.flat().map((request) => new URL(request.url).pathname);
  });
  expect(cached).toContain("/demo");
  const publicCovers = ["/art/daybreak.webp", "/art/daybreak-pocket.webp"];
  expect(
    cached.filter(
      (path) => path.startsWith("/art/") && !publicCovers.includes(path),
    ),
  ).toEqual([]);
  expect(
    cached.filter((path) =>
      /^\/(journal|account|auth|sign-in)(\/|$)/.test(path),
    ),
  ).toEqual([]);
});

test("a pocket-sized demo visit warms only its smaller cover", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Checks the production service worker on Chromium.",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Explore the demo" }).click();
  await expect
    .poll(() =>
      page.evaluate(async () =>
        Boolean(await caches.match("/art/daybreak-pocket.webp")),
      ),
    )
    .toBe(true);
  expect(
    await page.evaluate(async () =>
      Boolean(await caches.match("/art/daybreak.webp")),
    ),
  ).toBe(false);
});
