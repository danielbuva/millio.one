import { expect, test } from "@playwright/test";
import { choice, forward } from "./ritual";

test("a hidden breathing session falls silent and resumes from the same phase", async ({
  page,
}) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      // Count requests to the original recording without replacing playback.
      if (!this.muted && this.src.endsWith("/original/gong.mp3")) {
        const marker = document.documentElement.dataset;
        marker.gongCues = String(Number(marker.gongCues ?? 0) + 1);
      }
      return play.call(this);
    };
  });
  await page.goto("/demo#breathe");
  await choice(page, "5").click();
  await choice(page, "1 min").click();
  await page.getByRole("button", { name: /copper-plated aluminium/ }).click();
  await forward(page);
  await expect(
    page.getByRole("heading", { name: "get comfortable" }),
  ).toBeVisible();
  await page.clock.fastForward(3700);
  await expect(
    page.getByRole("heading", { name: "inhale", exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("heading", { name: "hold", exact: true }),
  ).toBeVisible();
  const gong = page.locator("html");
  // Setup preview plus the first two phase boundaries.
  await expect(gong).toHaveAttribute("data-gong-cues", "3");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(
    page.getByRole("heading", { name: "session paused" }),
  ).toBeVisible();
  await page.clock.fastForward(90_000);
  await expect(gong).toHaveAttribute("data-gong-cues", "3");
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await choice(page, "resume").click();
  await expect(
    page.getByRole("heading", { name: "hold", exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(59_000);
  await expect(page.getByRole("heading", { name: "good job!" })).toBeVisible();
  await expect(page.getByText("01:05", { exact: true })).toBeVisible();
  await forward(page);
  await expect(page.getByRole("heading", { name: "journey." })).toBeVisible();
});

test("a session deep link requires an explicit start before recording", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/demo#breathe/now");
  await expect(page.getByRole("heading", { name: "breathe." })).toBeVisible();
  await expect(page).toHaveURL(/#breathe$/);
  await page.clock.fastForward(190_000);
  await expect(page.getByRole("heading", { name: "breathe." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "good job!" })).toHaveCount(0);
});
