import { expect, type Page, test } from "@playwright/test";
import { checkWidth } from "./accessibility";
import { choose, rate, turn, writeAnswer } from "./ritual";

async function progressAndQuestion(page: Page) {
  const [progress, question] = await Promise.all([
    page.getByRole("img", { name: /^page \d+ of \d+$/ }).boundingBox(),
    page.getByRole("heading", { level: 1 }).boundingBox(),
  ]);
  if (!progress || !question) throw new Error("The journal prompt is missing.");
  return { progress: progress.y, question: question.y };
}

async function expectAlignedChoices(page: Page) {
  const options = page.getByRole("button", { name: /of 5$/ });
  await expect(options).toHaveCount(5);
  const [left, right, ...choices] = await Promise.all([
    turn(page, "left").boundingBox(),
    turn(page, "right").boundingBox(),
    ...Array.from({ length: 5 }, (_, index) =>
      options.nth(index).boundingBox(),
    ),
  ]);
  if (!left || !right) throw new Error("The journal arrows are missing.");
  const center = left.y + left.height / 2;
  expect(Math.abs(right.y + right.height / 2 - center)).toBeLessThanOrEqual(1);
  for (const option of choices) {
    if (!option) throw new Error("A rating choice is missing.");
    expect(Math.abs(option.y + option.height / 2 - center)).toBeLessThanOrEqual(
      1,
    );
  }
  await checkWidth(page);
}

test("evening questions and progress keep their positions from rating through completion", async ({
  page,
}) => {
  await page.goto("/demo#evening/check-in");
  const question = page.getByRole("heading", { level: 1 });
  await expect(question).toHaveText("how well rested did you feel today?");
  await page.evaluate(() => document.fonts.ready);
  const anchor = await progressAndQuestion(page);

  async function check(text: RegExp) {
    await expect(question).toHaveText(text);
    expect(await progressAndQuestion(page)).toEqual(anchor);
  }

  for (const prompt of [/well rested/, /stressful/, /productive/]) {
    await check(prompt);
    await expectAlignedChoices(page);
    await rate(page);
  }
  await check(/how would you describe/);
  await choose(page, "calm");
  await check(/influencing your feelings/);
  await choose(page, "nature");
  await check(/summarize your day/);
  await writeAnswer(page, "The evening cooled as the light faded.");
  await expect(page.getByRole("textbox")).toHaveValue("");
  expect(await progressAndQuestion(page)).toEqual(anchor);
  await writeAnswer(page, "The quiet made it easy to pay attention.");
  await check(/good job/);
});

test("morning and mood choices stay on the arrow line, even when the mood page shows its date", async ({
  page,
}) => {
  await page.goto("/demo#morning/check-in");
  await expect(
    page.getByRole("heading", { name: /how was your sleep/ }),
  ).toBeVisible();
  await expectAlignedChoices(page);
  await page.goto("/demo#mood/check-in");
  await expect(
    page.getByRole("heading", { name: /how are you feeling/ }),
  ).toBeVisible();
  await expectAlignedChoices(page);
});
