import { expect, test } from "@playwright/test";
import { checkAccessibility } from "./accessibility";
import { choice, forward, turn } from "./ritual";

test("pace and chime labels stay steady except for the hidden gong reveal", async ({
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
  await gong.click();
  await expect(gong).toHaveCSS("transform", /matrix\(1\.5/);
  await expect(gong.locator(".bowl")).toHaveCSS("position", "absolute");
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
  await page.clock.fastForward(12000);
  await expect(page.locator(".breath-phase")).toHaveCSS("opacity", "0");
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
