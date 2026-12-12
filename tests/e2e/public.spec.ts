import { expect, test } from "@playwright/test";
import { checkAccessibility, checkWidth } from "./accessibility";

test("the eye opens alone and the revealed arrow goes directly to login", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const eye = page.getByRole("img", { name: "Millio’s eye" });
  const arrow = page.getByRole("button", { name: "Continue to sign in" });
  await expect(eye).toBeVisible();
  // Dark Reader rewrites inline colors before React hydrates the eye.
  const layers = eye.locator("img");
  await expect(layers).toHaveCount(3);
  expect(
    await layers.evaluateAll((images) => images.some((img) => img.style.color)),
  ).toBe(false);
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("link")).toHaveCount(0);
  await expect(arrow).toHaveCSS("animation-name", "opening-arrow-in");
  await expect(arrow).toHaveCSS("opacity", "1");
  await expect(eye).toBeVisible();
  await arrow.click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "login" })).toBeVisible();
});

test("with reduced motion, the keyboard opens login and the sample journal", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const arrow = page.getByRole("button", { name: "Continue to sign in" });
  await expect(arrow).toHaveCSS("animation-name", "none");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("heading", { name: "login" })).toBeVisible();
  const demo = page.getByRole("link", { name: "demo user" });
  await demo.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: /good (afternoon|evening|morning)/ }),
  ).toBeVisible();
  await checkWidth(page);
});

test("partial public video and ambient audio responses can be reused for an hour", async ({
  request,
}) => {
  for (const path of [
    "/original/Clouds.mp4",
    "/original/Sparkles.mp4",
    "/ambient/rain.mp3",
    "/ambient/ocean.mp3",
    "/ambient/forest.mp3",
    "/ambient/fireplace.mp3",
  ]) {
    const response = await request.get(path, { headers: { Range: "bytes=0-8" } });
    expect(response.status()).toBe(206);
    expect(response.headers()["cache-control"]).toBe(
      "public, max-age=3600, must-revalidate",
    );
  }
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
