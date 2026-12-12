import { expect, type Page, test } from "@playwright/test";
import { checkWidth } from "./accessibility";
import { choice } from "./ritual";

test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
  // The demo seeds entries relative to today. Cross the year boundary and
  // include a late-night California entry whose UTC date is the next day.
  await page.clock.setFixedTime(new Date("2026-01-01T20:00:00Z"));
});

async function fromJourney(page: Page, name: string) {
  await page.goto("/demo#journey");
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${name}.`);
  await checkWidth(page);
}

async function returnToJourney(page: Page) {
  await choice(page, "return to journey").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("journey.");
}

test("calendar keeps local dates and the selected day after reading an entry", async ({
  page,
}) => {
  await fromJourney(page, "calendar");
  await expect(page.getByText("no entries for this day.")).toBeVisible();
  await choice(page, "previous month").click();
  const day = choice(page, "December 30, 2025, 2 entries");
  await day.click();
  const entries = page.locator('a[href^="#entry/"]');
  await expect(entries).toHaveCount(2);
  await expect(
    entries.filter({ hasText: "plates were cleared" }),
  ).toBeVisible();
  await entries.filter({ hasText: "radiator ticks" }).click();
  await expect(
    page.getByRole("region", { name: "entry contents" }),
  ).toContainText("fewer tabs, more windows");
  await page.getByRole("link", { name: "go back" }).click();
  await expect(day).toHaveAttribute("aria-pressed", "true");
  await expect(entries).toHaveCount(2);
  await choice(page, "next month").click();
  await expect(choice(page, "January 1, 2026, 0 entries")).toBeVisible();
  await returnToJourney(page);
});

test("search combines feelings, activity, dates and text from a second answer", async ({
  page,
}) => {
  await fromJourney(page, "search");
  const query = page.getByRole("searchbox", { name: "search entries" });
  const entries = page.locator('a[href^="#entry/"]');
  const activity = page.getByRole("combobox", { name: "activity" });
  await page.getByRole("combobox", { name: "feeling" }).selectOption("happy");
  await expect(entries).toHaveCount(2);
  await activity.selectOption("nightly");
  await expect(page.getByText("no matching entries.")).toBeVisible();
  await activity.selectOption("mood");
  await query.fill("SILENCE");
  await expect(entries).toHaveCount(1);
  await expect(entries).toContainText("Read beside a friend");
  await expect(page).toHaveURL(/\/demo#search$/);
  await entries.click();
  await expect(page.getByText(/leaves room for silence/)).toBeVisible();
  await page.getByRole("link", { name: "go back" }).click();
  await expect(query).toHaveValue("SILENCE");
  await page.getByLabel("date", { exact: true }).fill("2025-12-05");
  await expect(page.getByText("no matching entries.")).toBeVisible();
  await query.fill("");
  await expect(entries).toHaveCount(1);
  await expect(entries).toContainText("message my sister sent");
  await choice(page, "clear filters").click();
  await expect(entries.filter({ hasText: "radiator ticks" })).toBeVisible();
  await returnToJourney(page);
});

test("a memory links to the original reflection and its second response", async ({
  page,
}) => {
  await fromJourney(page, "memories");
  await expect(page.getByRole("heading", { name: "a week ago" })).toBeVisible();
  const other = page
    .locator(".memory")
    .filter({ has: choice(page, "another memory") })
    .getByRole("link");
  const first = await other.getAttribute("href");
  if (!first) throw new Error("The featured memory must link to an entry.");
  await choice(page, "another memory").click();
  await expect(other).not.toHaveAttribute("href", first);
  const selected = await other.getAttribute("href");
  if (!selected) throw new Error("The selected memory needs an entry.");
  await page.getByRole("link", { name: /Listen to the whole story/i }).click();
  await expect(
    page.getByText(/a story I might otherwise have missed/),
  ).toBeVisible();
  await page.getByRole("link", { name: "go back" }).click();
  await expect(other).toHaveAttribute("href", selected);
  await returnToJourney(page);
});

test("year in reflection can revisit last year's journal on New Year's Day", async ({
  page,
}) => {
  await fromJourney(page, "year in reflection");
  const year = page.getByRole("combobox", { name: "year" });
  await year.selectOption("2026");
  await expect(page.getByText(/no entries here yet/)).toBeVisible();
  await year.selectOption("2025");
  await expect(
    page.getByRole("heading", { name: /17 entries across 14 days/ }),
  ).toBeVisible();
  await expect(page.getByText(/12 minutes of stillness/)).toBeVisible();
  await page.getByRole("button", { name: /december/i }).click();
  await expect(page.getByText(/message my sister sent/)).toBeVisible();
  await page.getByRole("link", { name: /message my sister sent/ }).click();
  await page.getByRole("link", { name: "go back" }).click();
  await expect(year).toHaveValue("2025");
  await returnToJourney(page);
});

test("insights compares the two friend check-ins with the two work check-ins", async ({
  page,
}) => {
  await page.goto("/demo#mood");
  await page.getByRole("link", { name: /average mood/ }).click();
  const topic = page.getByRole("combobox", { name: "compare mood by" });
  const comparison = page.locator(".mood-comparison").getByRole("definition");
  await topic.selectOption("friends");
  await expect(comparison).toHaveText(["4.5/5", "3.3/5"]);
  await topic.selectOption("work");
  await expect(comparison).toHaveText(["2.0/5", "4.2/5"]);
  await choice(page, "return to mood").click();
  await expect(page.getByRole("link", { name: /average mood/ })).toBeVisible();
});
