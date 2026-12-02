import { expect, type Page } from "@playwright/test";

export const turn = (page: Page, direction: "left" | "right" = "right") =>
  page.locator(`button[data-page-turn="${direction}"]`);
export const choice = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

export async function forward(page: Page) {
  await expect(turn(page)).toBeEnabled();
  await turn(page).click();
}

export async function rate(page: Page, level = 3) {
  await page.getByRole("button", { name: new RegExp(`${level} of 5`) }).click();
  await forward(page);
}

export async function choose(page: Page, value: string) {
  const option = choice(page, value);
  if ((await option.getAttribute("aria-pressed")) !== "true")
    await option.click();
  await forward(page);
}

export async function morningWriting(page: Page) {
  await expect(
    page.getByRole("heading", { name: /how was your sleep/i }),
  ).toBeVisible();
  await rate(page, 4);
  await expect(
    page.getByRole("heading", { name: /how motivated are you/i }),
  ).toBeVisible();
  await rate(page, 3);
  await expect(
    page.getByRole("heading", { name: /main focus/i }),
  ).toBeVisible();
  await choose(page, "nature");
  await expect(page.getByRole("textbox")).toBeVisible();
}

export async function writeAnswer(page: Page, value: string) {
  const question = await page.getByRole("heading", { level: 1 }).textContent();
  if (!question) throw new Error("Expected a visible journal prompt.");
  await page.getByRole("textbox").fill(value);
  await forward(page);
  return question;
}

export async function finishMorning(page: Page, answer: string) {
  await writeAnswer(page, answer);
  await writeAnswer(page, "A kettle warming before the sun comes up.");
  await expect(page.getByRole("heading", { name: "good job!" })).toBeVisible();
  await forward(page);
}
