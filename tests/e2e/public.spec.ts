import { expect, test } from "@playwright/test";
import { checkAccessibility, checkWidth } from "./accessibility";

test("the landing page offers a keyboard-operable sample journal", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("button[data-page-turn=right]")).toBeEnabled();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#land-text-1")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  const demo = page.getByRole("link", { name: "demo user" });
  await demo.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: /good (afternoon|evening|morning)/ }),
  ).toBeVisible();
  await checkWidth(page);
});

test("private routes require a session and prohibit shared response caching", async ({
  request,
}) => {
  for (const path of ["/journal", "/account"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect([303, 307, 308]).toContain(response.status());
    expect(response.headers().location).toContain("/sign-in");
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
});

for (const path of ["/", "/demo", "/sign-in"]) {
  test(`automated accessibility checks for ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    if (path === "/demo") {
      await expect(
        page.getByRole("link", { name: /morning preparation/i }).first(),
      ).toBeVisible();
    }
    if (path !== "/")
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await checkWidth(page);
    await checkAccessibility(page);
  });
}

test("a browser requesting dark colors retains readable journal controls", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/demo");
  await expect(
    page.getByRole("link", { name: /morning preparation/i }).first(),
  ).toBeVisible();
  await checkAccessibility(page);
});

test("the installation manifest and home-screen icons resolve", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();
  const response = await request.get(new URL(href ?? "", page.url()).href);
  expect(response.ok()).toBe(true);
  const manifest: { display: string; icons: { src: string; sizes: string }[] } =
    await response.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
  for (const icon of manifest.icons) {
    const image = await request.get(new URL(icon.src, response.url()).href);
    expect(image.ok()).toBe(true);
    expect(image.headers()["content-type"]).toMatch(/^image\//);
  }
});
