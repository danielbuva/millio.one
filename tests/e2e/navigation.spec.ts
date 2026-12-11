import { expect, test } from "@playwright/test";
import { turn } from "./ritual";

declare global {
  interface Window {
    recordedPageTurns: { file: string; volume: number }[];
  }
}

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
