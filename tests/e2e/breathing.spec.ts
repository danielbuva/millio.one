import { expect, test } from "@playwright/test";
import { checkAccessibility } from "./accessibility";

test("a breathing session can pause, resume and record only time actually practiced", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/demo#breathing");
  await checkAccessibility(page);
  await page.getByRole("button", { name: "Start breathing" }).click();
  await expect(page.getByText("Breathe in", { exact: true })).toBeVisible();
  await page.clock.fastForward(4200);
  await expect(page.getByText("Hold gently", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  const remaining = page.getByRole("heading", { name: /remaining/ });
  const before = await remaining.textContent();
  await page.clock.fastForward(30_000);
  await expect(remaining).toHaveText(before ?? "");
  await page.getByRole("button", { name: "Resume" }).click();
  await page.clock.fastForward(1100);
  await page.getByRole("button", { name: "Finish early" }).click();
  await page.getByRole("button", { name: "Save session" }).click();
  await page
    .getByRole("link", { name: /A breathing pause/ })
    .first()
    .click();
  await expect(page.getByText(/0:0[56] of breathing/)).toBeVisible();
});
