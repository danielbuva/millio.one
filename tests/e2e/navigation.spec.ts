import { expect, test } from "@playwright/test";
import { turn } from "./ritual";

declare global {
  interface Window {
    recordedPageTurns: { file: string; volume: number }[];
  }
}

test("leaving home releases both tile videos and returning restores motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/demo");
  const tiles = page.locator("video.tile-video[src]");
  await expect(tiles).toHaveCount(2);
  const original = await page.evaluateHandle(() =>
    Array.from(document.querySelectorAll<HTMLVideoElement>("video.tile-video")),
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".nav-link-active")).toHaveText("mood");
  await expect
    .poll(() =>
      original.evaluate((videos) =>
        videos.every(
          (video) =>
            !video.isConnected && video.networkState === video.NETWORK_EMPTY,
        ),
      ),
    )
    .toBe(true);
  await original.dispose();

  await page.keyboard.press("ArrowLeft");
  await expect(tiles).toHaveCount(2);
  await expect(tiles.first()).toHaveAttribute("src", /Clouds\.mp4$/);
  await expect(tiles.last()).toHaveAttribute("src", /Sparkles\.mp4$/);
  for (const tile of await tiles.all()) {
    // Some CI browsers ship without H.264 support.
    if (
      await tile.evaluate((v: HTMLVideoElement) =>
        v.canPlayType('video/mp4; codecs="avc1.42E01E"'),
      )
    ) {
      await expect
        .poll(() => tile.evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeGreaterThan(0);
    }
  }
});

test("each physical page arrow retains its sound, direction and circular destination", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    // Exercise the media element fallback even when the browser supports Web Audio.
    Object.defineProperty(window, "AudioContext", { value: undefined });
    window.recordedPageTurns = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const match = /PageTurn[1-4]\.mp3/i.exec(this.src);
      if (match) {
        window.recordedPageTurns.push({ file: match[0], volume: this.volume });
      }
      return play.call(this);
    };
  });
  await page.goto("/demo#home", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: /good (morning|afternoon|evening)/i }),
  ).toBeVisible();
  const sequence = ["mood", "journey", "home", "mood"];
  for (const [index, screen] of sequence.entries()) {
    await page.evaluate(
      (value) => {
        Math.random = () => value;
      },
      (index + 0.5) / 4,
    );
    await turn(page).click();
    await expect(page).toHaveURL(new RegExp(`#${screen}$`));
  }
  expect(await page.evaluate(() => window.recordedPageTurns)).toEqual(
    [1, 2, 3, 4].map((n) => ({ file: `PageTurn${n}.mp3`, volume: 0.3 })),
  );
  // Move keyboard focus off the physical button as a reader would between pages.
  await page.locator("body").click({ position: { x: 2, y: 2 } });
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/#home$/);
  await expect(
    page.getByRole("link", { name: /morning preparation/i }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/#journey$/);
  await page.getByRole("link", { name: "you", exact: true }).click();
  await expect(page.getByRole("heading", { name: "you." })).toBeVisible();
  await page
    .locator(".profile-links")
    .getByRole("link", { name: "preferences" })
    .click();
  await expect(
    page.getByRole("heading", { name: "preferences." }),
  ).toBeVisible();
  await turn(page, "left").click();
  await expect(page.getByRole("heading", { name: "you." })).toBeVisible();
  await turn(page, "left").click();
  await expect(page.getByRole("heading", { name: "journey." })).toBeVisible();
  await page.getByRole("link", { name: "you", exact: true }).click();
  await page.getByRole("button", { name: "mute", exact: true }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: "unmute", exact: true }),
  ).toBeVisible();
  await turn(page).click();
  await expect(
    page.getByRole("link", { name: /morning preparation/i }),
  ).toBeVisible();
  await turn(page).click();
  await expect(page).toHaveURL(/#mood$/);
  expect(await page.evaluate(() => window.recordedPageTurns)).toEqual([]);
});

test.describe("cold journal screens", () => {
  test.use({ serviceWorkers: "block" });

  test("a slow screen leaves the current page usable and the last turn wins", async ({
    page,
    request,
  }) => {
    const html = await (await request.get("/demo")).text();
    const chunks = new Set<string>();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/_next/static/chunks/*.js", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (!html.includes(path)) {
        chunks.add(path);
        await pending;
      }
      await route.continue();
    });
    await page.goto("/demo", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".home-date")).not.toBeEmpty();
    const home = page.getByRole("region", { name: "daily reflections" });
    try {
      await home.getByRole("link", { name: /morning preparation/ }).click();
      await expect(page).toHaveURL(/#morning\/check-in$/);
      await expect.poll(() => chunks.size).toBeGreaterThan(0);
      await expect(home).toBeVisible();
      await page.getByRole("link", { name: "you", exact: true }).click();
      await expect(page).toHaveURL(/#you$/);
      await expect(home).toBeVisible();
      await expect(page.locator(".original-wait")).toHaveCount(0);
    } finally {
      release();
    }
    await expect(page.getByRole("heading", { name: "you." })).toBeVisible();
    await turn(page, "left").click();
    await expect(home).toBeVisible();
  });
});

test("public pages return to the same demo controls", async ({ page }) => {
  await page.goto("/demo#you");
  await page.getByRole("link", { name: "about" }).click();
  await expect(page.getByRole("heading", { name: "about." })).toBeVisible();
  await turn(page, "left").click();
  await expect(page.getByRole("heading", { name: "you." })).toBeVisible();
  await page.getByRole("link", { name: "preferences" }).click();
  await page.getByRole("link", { name: "privacy" }).click();
  await expect(page.getByRole("heading", { name: "privacy." })).toBeVisible();
  await turn(page, "left").click();
  await expect(
    page.getByRole("heading", { name: "preferences." }),
  ).toBeVisible();
});
