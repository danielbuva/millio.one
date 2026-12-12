import { expect, type Page, test } from "@playwright/test";
import { choice, forward } from "./ritual";

test.use({ reducedMotion: "reduce" });

const vertical = (page: Page, direction: "up" | "down") =>
  page.locator(`button[data-page-turn="${direction}"]`);

async function expectPage(page: Page, screen: string) {
  await expect(page).toHaveURL(new RegExp(`#${screen}$`));
  const name =
    screen === "home" ? /good (morning|afternoon|evening)/i : `${screen}.`;
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

test("vertical arrows turn through the shelf and wrap back home", async ({
  page,
}) => {
  await page.goto("/demo#home");
  await expectPage(page, "home");
  for (const screen of ["write", "sit", "insights", "home"]) {
    await vertical(page, "down").click();
    await expectPage(page, screen);
  }
  await vertical(page, "down").click();
  await expectPage(page, "write");
  await vertical(page, "up").click();
  await expectPage(page, "home");
});

test("arrow keys turn the shelf from the body and stay in the writing area while typing", async ({
  page,
}) => {
  await page.goto("/demo#home");
  await expectPage(page, "home");

  async function press(key: "ArrowDown" | "ArrowUp", screen: string) {
    await page.locator("body").click({ position: { x: 2, y: 2 } });
    await page.keyboard.press(key);
    await expectPage(page, screen);
  }

  await press("ArrowDown", "write");
  const writing = page.getByRole("textbox", { name: "write freely" });
  const text = "The light changed.\nThe rain stopped.";
  await writing.fill(text);
  for (const key of ["ArrowUp", "ArrowDown"]) {
    await writing.press(key);
    await expectPage(page, "write");
    await expect(writing).toBeFocused();
    await expect(writing).toHaveValue(text);
  }
  for (const screen of ["sit", "insights", "home"]) {
    await press("ArrowDown", screen);
  }
  for (const screen of ["insights", "sit", "write", "home"]) {
    await press("ArrowUp", screen);
  }
});

test("turning right keeps a page and journey edits survive a reload", async ({
  page,
}) => {
  await page.goto("/demo#journey");
  await expectPage(page, "journey");
  await vertical(page, "down").click();
  await expectPage(page, "write");
  const writing = page.getByRole("textbox", { name: "write freely" });
  const original = "A wren landed on the fence.";
  const edited = "Two wrens landed on the fence.\n\nOne began to sing.";
  await writing.fill(original);
  await forward(page);
  await expect(page.getByText(/page kept\./)).toBeVisible();
  await expect(writing).toHaveValue("");

  await vertical(page, "up").click();
  await expectPage(page, "journey");
  await page.getByRole("link").filter({ hasText: original }).click();
  await expect(page.getByText(original, { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "edit", exact: true }).click();
  await expect(writing).toHaveValue(original);
  await writing.fill(edited);
  await forward(page);
  await expect(page.getByText(edited, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(edited, { exact: true })).toBeVisible();
  await expect(page.locator(".entry-detail-body > p")).toHaveJSProperty(
    "innerText",
    edited,
  );
});

test("the sitting ring and controls fit above the navigation on short phones", async ({
  page,
}) => {
  await page.goto("/demo#sit");
  const ring = page.getByRole("button", { name: /begin sitting/ });
  await expect(ring).toBeVisible();
  for (const [width, height] of [
    [390, 664],
    [360, 640],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(ring).toBeInViewport({ ratio: 1 });
    await expect(choice(page, "20")).toBeInViewport({ ratio: 1 });
    await expect(vertical(page, "down")).toBeInViewport({ ratio: 1 });
  }
});

test("a one-minute sit finishes automatically and appears in the journey", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/demo#sit");
  await choice(page, "1").click();
  await choice(page, "begin sitting for 1 minute").click();
  await expect(choice(page, "pause, 1 minute left")).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(
    page.getByText("you sat for 1 minute.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "see entry" })).toBeVisible();
  await page.goto("/demo#journey");
  await expectPage(page, "journey");
  await expect(
    page.getByRole("link", { name: /meditation.*you sat for 1 minute$/ }),
  ).toBeVisible();
});

test("insights shows 30-day statistics and the demo mood chart", async ({
  page,
}) => {
  await page.goto("/demo#insights");
  await expectPage(page, "insights");
  const stats = page.locator(".insight-stats");
  await expect(stats).toBeVisible();
  await expect(stats.getByRole("term")).toHaveText([
    "days you showed up",
    "entries",
    "minutes of stillness",
  ]);
  await expect(stats.getByRole("definition")).toHaveText(["14/30", "17", "12"]);
  const chart = page.getByRole("img", { name: "mood over the last 30 days" });
  await expect(chart).toBeVisible();
  await expect(chart.locator("circle")).toHaveCount(8);
});

test("leaving a running sit through insights keeps the partial session in journey", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/demo#sit");
  await choice(page, "3").click();
  await choice(page, "begin sitting for 3 minutes").click();
  await expect(choice(page, "pause, 3 minutes left")).toBeVisible();
  await page.clock.fastForward(75_000);
  await expect(page.getByRole("timer")).toHaveText("2 minutes left");
  await page.getByRole("link", { name: "insights" }).click();
  await expectPage(page, "insights");
  await page.goto("/demo#journey");
  await expectPage(page, "journey");
  await expect(
    page.getByRole("link", {
      name: /meditation.*you sat for 1 minute, 1[5-9] seconds$/,
    }),
  ).toHaveCount(1);
});

test("a failed turn keeps the same sit available for a single retry", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/demo#sit");
  await choice(page, "3").click();
  await choice(page, "begin sitting for 3 minutes").click();
  await page.clock.fastForward(75_000);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "millio.demo.tab.v1") {
        Storage.prototype.setItem = write;
        throw new DOMException("Storage full", "QuotaExceededError");
      }
      write.call(this, key, value);
    };
  });
  await page.getByRole("link", { name: "insights" }).click();
  await expect(choice(page, "try again")).toBeVisible();
  await expectPage(page, "sit");
  await choice(page, "try again").click();
  await expect(page.getByRole("link", { name: "see entry" })).toBeVisible();
  await page.goto("/demo#journey");
  await expect(
    page.getByRole("link", {
      name: /meditation.*you sat for 1 minute, 1[5-9] seconds$/,
    }),
  ).toHaveCount(1);
});
