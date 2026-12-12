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
  for (const screen of ["write", "sit", "insights"]) {
    await page.goto(`/demo#${screen}`);
    await expect(
      page.getByRole("heading", { name: `${screen}.` }),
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
