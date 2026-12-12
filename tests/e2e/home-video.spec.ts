import { expect, test } from "@playwright/test";

test("home videos follow visibility and motion preferences", async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/demo");
  await expect(page.locator(".home-date")).not.toBeEmpty();
  // Exercise the native video player's range requests through the worker.
  if (browserName === "chromium")
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const [morning, evening] = await page.locator(".tile-video").all();
  for (const video of [morning, evening]) {
    await expect(video).toHaveAttribute("poster", /\.jpg$/);
    await expect(video).not.toHaveAttribute("src");
  }

  // Move just one tile out of view, independent of the device's screen size.
  const hidden = await page.addStyleTag({
    content:
      "#check-ins a:last-child { transform: translateY(200vh); transition: none; }",
  });
  await expect(evening).not.toBeInViewport();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(morning).toHaveJSProperty("paused", false);
  await expect(evening).not.toHaveAttribute("src");
  await hidden.evaluate((style) => style.parentNode?.removeChild(style));
  await expect(evening).toHaveJSProperty("paused", false);
  await expect
    .poll(() => evening.evaluate((video: HTMLVideoElement) => video.currentTime))
    .toBeGreaterThan(0.1);
  await expect(evening).toHaveJSProperty("error", null);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(morning).toHaveJSProperty("paused", true);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(morning).toHaveJSProperty("paused", false);
  await morning.evaluate((video) => {
    video.style.display = "none";
  });
  await expect(morning).toHaveJSProperty("paused", true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(evening).not.toHaveAttribute("src");
});
