import { expect, test } from "@playwright/test";
import { checkAccessibility, checkWidth } from "./accessibility";
import { choice } from "./ritual";

test.use({ reducedMotion: "reduce" });

test("an open journal updates its greeting at local noon", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-11T19:59:00Z") });
  await page.goto("/demo");
  await expect(page.getByRole("link", { name: /write freely/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /good morning/ })).toBeVisible();
  await page.clock.fastForward(61_000);
  await expect(page.getByRole("heading", { name: /good afternoon/ })).toBeVisible();
});

test("bookmarking and removing a bookmark update the collection across reloads", async ({
  page,
}) => {
  await page.goto("/demo#journey");
  const pageLink = page.getByRole("link").filter({ hasText: "radiator ticks" });
  await pageLink.click();
  const bookmark = choice(page, "bookmark entry");
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await bookmark.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "go back" }).click();
  await page.getByRole("link", { name: "bookmarks", exact: true }).click();
  await expect(page.locator(".entries a")).toHaveCount(1);
  await pageLink.click();
  await bookmark.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "go back" }).click();
  await expect(page.getByText(/no bookmarks yet/)).toBeVisible();
});

test("a letter stays sealed across reload until local midnight, then opens and can be deleted", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-12-31T07:59:00Z") });
  await page.goto("/demo#journey");
  await page.getByRole("link", { name: "letters", exact: true }).click();
  const body = "I hope you still take the long way home.";
  const field = page.getByRole("textbox", {
    name: /letter to your future self/,
  });
  const date = page.getByLabel("open on");
  const seal = choice(page, "seal letter");
  await expect(seal).toBeDisabled();
  await field.fill(body);
  await date.fill("2026-12-31");
  await choice(page, "return to journey").click();
  await page.getByRole("link", { name: "letters", exact: true }).click();
  await expect(field).toHaveValue(body);
  await expect(date).toHaveValue("2026-12-31");
  await seal.click();
  await expect(page.getByText("opens December 31, 2026")).toBeVisible();
  await page.reload();
  await expect(page.getByText("opens December 31, 2026")).toBeVisible();
  await expect(page.getByText(body)).toHaveCount(0);
  await page.clock.fastForward(61_000);
  await page.getByText(/read letter from December 30/).click();
  await expect(page.getByText(body)).toBeVisible();
  await choice(page, "delete letter").click();
  await choice(page, "keep").click();
  await expect(page.getByText(body)).toBeVisible();
  await choice(page, "delete letter").click();
  await choice(page, "delete forever").click();
  await expect(field).toHaveValue("");
  await page.reload();
  await expect(field).toBeVisible();
  await expect(page.getByText(body)).toHaveCount(0);
});

test("home greets a returning writer, and preserves the original greeting by time of day", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-11T19:00:00Z"));
  await page.goto("/demo#home");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "good morning.",
  );
  await page.getByRole("link", { name: /write freely/ }).click();
  await page.getByRole("textbox").fill("A snowy morning.");
  await choice(page, "keep this page").click();
  await expect(page.getByText(/page kept/)).toBeVisible();
  await choice(page, "return home").click();
  await expect(page.getByText("welcome back.")).toBeVisible();
});

test("new journal views fit a phone and keep their controls accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  for (const id of [
    "journey",
    "calendar",
    "search",
    "memories",
    "year",
    "bookmarks",
    "letters",
    "write",
    "sit",
    "insights",
  ]) {
    await page.goto(`/demo#${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(id);
    await checkWidth(page);
    await checkAccessibility(page);
  }
});
