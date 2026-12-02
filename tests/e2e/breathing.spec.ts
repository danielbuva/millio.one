import { expect, test } from "@playwright/test";
import { checkAccessibility } from "./accessibility";
import { choice, forward, turn } from "./ritual";

test("the gong reveals instantly without shifting the surrounding layout vertically", async ({
  page,
}) => {
  await page.goto("/demo#breathe");
  const pace = choice(page, "5");
  await pace.click();
  await expect(pace).toHaveCSS("transform", "none");
  await expect(pace).toHaveAttribute("aria-pressed", "true");
  const wind = choice(page, "wind");
  await wind.click();
  await expect(wind).toHaveCSS("transform", "none");
  const gong = page.getByRole("button", { name: /copper-plated aluminium/ });
  const bell = choice(page, "bell");
  const center = (option: typeof gong) =>
    option.evaluate((element) => {
      const { x, width } = element.getBoundingClientRect();
      return x + width / 2;
    });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const [gongBefore, leftBefore, rightBefore] = await Promise.all([
    center(gong),
    center(bell),
    center(wind),
  ]);
  const label = gong.locator(".bowl");
  const row = page.locator(".chime-choices");
  const layout = () =>
    row.evaluate((element) => {
      const { height, top } = element.getBoundingClientRect();
      return { height, top };
    });
  const layoutBefore = await layout();
  await expect(label).toHaveCSS("font-size", "3px");
  await expect(label).toHaveCSS("transition-duration", "0s");
  await expect(row).toHaveCSS("transition-duration", "0s");
  await gong.click();
  await expect(gong).toHaveAttribute("aria-pressed", "true");
  await expect(label).toHaveCSS("white-space", "normal");
  expect(await layout()).toEqual(layoutBefore);
  expect(await center(gong)).toBeCloseTo(gongBefore, 0);
  expect(await center(bell)).toBeLessThan(leftBefore);
  expect(await center(wind)).toBeGreaterThan(rightBefore);
  expect(await label.evaluate((element) => element.scrollWidth)).toBe(
    await label.evaluate((element) => element.clientWidth),
  );
  await gong.click();
  await expect(gong).toHaveAttribute("aria-pressed", "false");
  expect(await layout()).toEqual(layoutBefore);
});

test("breathing follows the chosen tempo and reveals quiet controls before finishing", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/demo#breathe");
  await expect(page.getByRole("heading", { name: "breathe." })).toBeVisible();
  await choice(page, "5").click();
  await choice(page, "none").click();
  await choice(page, "1 min").click();
  await checkAccessibility(page);
  await forward(page);
  await expect(
    page.getByRole("heading", { name: "get comfortable" }),
  ).toBeVisible();
  await page.clock.fastForward(3100);
  await expect(
    page.getByRole("heading", { name: "get comfortable" }),
  ).toBeVisible();
  await page.clock.fastForward(500);
  await expect(
    page.getByRole("heading", { name: "inhale", exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("heading", { name: "hold", exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("heading", { name: "exhale", exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(9000);
  const closing = page.getByRole("heading", {
    name: "it's okay to close your eyes.",
    exact: true,
  });
  await expect(closing).toHaveCSS("opacity", "1");
  await expect(closing).toHaveCSS("transition-duration", "0.3s, 0s");
  await page.clock.fastForward(1400);
  await expect(closing).toHaveCount(0);
  await expect(page.locator(".breath-phase")).toHaveCSS("opacity", "0");
  await page.clock.fastForward(1000);
  await page.mouse.move(25, 35);
  await page.getByRole("button", { name: "finish earlier" }).click();
  await expect(page.getByRole("heading", { name: "good job!" })).toBeVisible();
  await expect(page.getByText(/breaths/)).toBeVisible();
  await forward(page);
  await expect(page.getByRole("heading", { name: "journey." })).toBeVisible();
  await page.locator('a[href^="#entry/"]').first().click();
  await expect(page.getByRole("heading", { name: "breathe." })).toBeVisible();
  const formerEntry = page.url();
  await page.getByRole("button", { name: "breathe again" }).click();
  await expect(page).toHaveURL(/#breathe$/);
  await turn(page, "left").click();
  await expect(page).toHaveURL(formerEntry);
});

test("custom and untimed breathing use the stepped volume control", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/demo#breathe");
  const volume = page.getByRole("slider", { name: "volume" });
  await volume.press("ArrowRight");
  await expect(volume).toHaveAttribute("aria-valuetext", "35%");
  await expect(page.locator(".volume-steps [data-filled=true]")).toHaveCount(7);
  await choice(page, "none").click();
  const minutes = page.getByRole("spinbutton", { name: "minutes" });
  const preset = choice(page, "3 min");
  const activeUnderline = await preset.evaluate(
    (element) => getComputedStyle(element).borderBottomColor,
  );
  await expect(minutes).not.toHaveCSS("border-bottom-color", activeUnderline);
  await minutes.fill("2");
  await expect(choice(page, "2 min")).toHaveAttribute("aria-pressed", "false");
  await expect(minutes).toHaveCSS("border-bottom-color", activeUnderline);
  await preset.click();
  await expect(minutes).not.toHaveCSS("border-bottom-color", activeUnderline);
  await minutes.fill("0");
  await expect(turn(page)).toBeDisabled();
  await minutes.fill("5");
  await forward(page);
  await expect(
    page.getByRole("heading", { name: "get comfortable" }),
  ).toBeVisible();
  await page.clock.fastForward(3 * 60_000 + 11_000);
  await expect(page.locator(".circle-container")).toBeVisible();
  await page.clock.fastForward(2 * 60_000);
  await expect(page.getByRole("heading", { name: "good job!" })).toBeVisible();

  await turn(page, "left").click();
  await choice(page, "no timer").click();
  await expect(minutes).not.toHaveCSS("border-bottom-color", activeUnderline);
  await forward(page);
  await expect(
    page.getByRole("heading", { name: "get comfortable" }),
  ).toBeVisible();
  await page.clock.fastForward(10 * 60_000);
  await expect(page.locator(".circle-container")).toBeVisible();
  await page.mouse.move(25, 35);
  await choice(page, "finish session").click();
  await expect(page.getByRole("heading", { name: "good job!" })).toBeVisible();
});

test("an early exit during the settling-in cue returns to setup", async ({
  page,
}) => {
  await page.goto("/demo#breathe");
  await forward(page);
  await expect(
    page.getByRole("heading", { name: "get comfortable" }),
  ).toBeVisible();
  await turn(page, "left").click();
  await expect(page.getByRole("heading", { name: "breathe." })).toBeVisible();
});

test("inhale and exhale only skips both holds while keeping the phase guide", async ({
  page,
}) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted && this.src.endsWith("/original/bell.mp3")) {
        const marker = document.documentElement.dataset;
        marker.bellCues = String(Number(marker.bellCues ?? 0) + 1);
      }
      return play.call(this);
    };
  });
  await page.goto("/demo#breathe");
  await expect(choice(page, "every phase")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await choice(page, "5").click();
  const breathsOnly = choice(page, "inhale / exhale only");
  await breathsOnly.click();
  await expect(breathsOnly).toHaveAttribute("aria-pressed", "true");
  await forward(page);
  await expect(
    page.getByRole("heading", { name: "get comfortable" }),
  ).toBeVisible();
  const cues = page.locator("html");
  await page.clock.fastForward(3600);
  await expect(
    page.getByRole("heading", { name: "inhale", exact: true }),
  ).toBeVisible();
  await expect(cues).toHaveAttribute("data-bell-cues", "1");
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("heading", { name: "hold", exact: true }),
  ).toBeVisible();
  await expect(cues).toHaveAttribute("data-bell-cues", "1");
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("heading", { name: "exhale", exact: true }),
  ).toBeVisible();
  await expect(cues).toHaveAttribute("data-bell-cues", "2");
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("heading", { name: "hold", exact: true }),
  ).toBeVisible();
  await expect(cues).toHaveAttribute("data-bell-cues", "2");
});
