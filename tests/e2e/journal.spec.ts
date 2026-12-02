import { expect, test } from "@playwright/test";
import { checkAccessibility, checkWidth } from "./accessibility";
import {
  choice,
  choose,
  forward,
  morningWriting,
  rate,
  turn,
  writeAnswer,
} from "./ritual";

test("morning preparation preserves ratings, topics, both prompt snapshots and optional readiness", async ({
  page,
}) => {
  await page.goto("/demo#morning/check-in");
  await expect(turn(page)).toBeDisabled();
  await morningWriting(page);
  const question = await page.getByRole("heading", { level: 1 }).textContent();
  if (!question) throw new Error("Expected a visible journal prompt.");
  const writing = page.getByRole("textbox");
  await writing.fill("A heron at the shoreline.");
  await writing.press("ArrowLeft");
  await writing.press("Enter");
  await expect(writing).toBeFocused();
  await expect(page.getByRole("heading", { name: question })).toBeVisible();
  await turn(page, "left").click();
  await expect(choice(page, "nature")).toHaveAttribute("aria-pressed", "true");
  await forward(page);
  await expect(writing).toHaveValue(/A heron at the shoreline/);
  await writing.fill("m".repeat(601));
  await expect(turn(page)).toBeDisabled();
  await writing.fill("A heron at the shoreline.");
  await forward(page);
  const thanks = await writeAnswer(page, "A warm cup before sunrise.");
  await expect(
    page.getByText("do you feel prepared for your day?"),
  ).toBeVisible();
  await choice(page, "yes").click();
  await forward(page);
  await expect(page.getByRole("heading", { name: "journey." })).toBeVisible();
  await page.locator('a[href^="#entry/"]').first().click();
  await expect(
    page.getByText("A heron at the shoreline.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("A warm cup before sunrise.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("link", { name: "edit", exact: true }).click();
  await morningWriting(page);
  await expect(page.getByRole("heading", { name: question })).toBeVisible();
  await expect(writing).toHaveValue(/A heron/);
  await writeAnswer(page, "The heron turned toward the water.");
  await expect(page.getByRole("heading", { name: thanks })).toBeVisible();
  await forward(page);
  await forward(page);
  await expect(
    page.getByText("The heron turned toward the water.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "delete", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "confirm delete." }),
  ).toBeVisible();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("button",{name:"go back"}).click();
  await page.getByRole("button",{name:"delete",exact:true}).click();
  await confirm.getByRole("button",{name:"delete",exact:true}).click();
  await expect(page.getByRole("heading", { name: "journey." })).toBeVisible();
});

test("evening reflection walks three ratings, bounded feelings and influences, summary, prompt and readiness", async ({
  page,
}) => {
  await page.goto("/demo#evening/check-in");
  for (const question of [/well rested/i, /stress/i, /productive/i]) {
    await expect(page.getByRole("heading", { name: question })).toBeVisible();
    await rate(page);
  }
  await expect(page.getByText("select up to three")).toBeVisible();
  for (const word of ["calm", "grateful", "proud"])
    await choice(page, word).click();
  await expect(choice(page, "calm")).toHaveAttribute("aria-pressed", "true");
  await expect(choice(page, "excited")).not.toHaveAttribute(
    "aria-pressed",
    "true",
  );
  if (await choice(page, "excited").isEnabled())
    await choice(page, "excited").click();
  await expect(choice(page, "excited")).not.toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await forward(page);
  await choose(page, "family");
  await expect(
    page.getByRole("heading", { name: "summarize your day." }),
  ).toBeVisible();
  await writeAnswer(page, "We cooked outside and watched the clouds.");
  await writeAnswer(page, "There was time to listen.");
  await expect(
    page.getByText("do you feel prepared for your night?"),
  ).toBeVisible();
  await choice(page, "no").click();
  await forward(page);
  await expect(page.getByRole("heading", { name: "journey." })).toBeVisible();
});

test("mood check-in carries a chosen feeling into the writing prompt, response page and breathing invitation", async ({
  page,
}) => {
  await page.goto("/demo#mood/check-in");
  await expect(turn(page)).toBeDisabled();
  await checkWidth(page);
  await checkAccessibility(page);
  await page.getByRole("button", { name: /good/i }).click();
  await forward(page);
  await choose(page, "calm");
  await expect(
    page.getByRole("heading", { name: /making you feel calm/i }),
  ).toBeVisible();
  await choose(page, "nature");
  await expect(
    page.getByRole("heading", { name: /nature.*calm/i }),
  ).toBeVisible();
  await writeAnswer(page, "A walk beside still water.");
  await expect(
    page.getByRole("heading", { name: "calm and collected." }),
  ).toBeVisible();
  await forward(page);
  await writeAnswer(page, "The light through the leaves.");
  await expect(page.getByRole("heading", { name: "good job!" })).toBeVisible();
  await forward(page);
  await expect(
    page.getByRole("heading", { name: /breathing exercise/ }),
  ).toBeVisible();
  await choice(page, "yes").click();
  await expect(page.getByRole("heading", { name: "breathe." })).toBeVisible();
});
