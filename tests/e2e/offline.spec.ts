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
  await context.setOffline(true);
  await page.reload();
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
  expect(
    cached.filter((path) =>
      /^\/(journal|account|auth|sign-in)(\/|$)/.test(path),
    ),
  ).toEqual([]);
});
