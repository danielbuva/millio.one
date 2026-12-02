import { expect, type Page, test } from "@playwright/test";

async function snapshot(page: Page) {
  return page.evaluate(() => {
    const selectors = [
      ".book-header h1",
      '[data-page-turn="left"]',
      '[data-page-turn="right"]',
      ".book-footer nav > :nth-child(1)",
      ".book-footer nav > :nth-child(2)",
      ".book-footer nav > :nth-child(3)",
    ];
    return selectors.map((selector) => {
      const rect = document.querySelector(selector)?.getBoundingClientRect();
      if (!rect) throw new Error(`Missing fixed journal element ${selector}`);
      return [rect.x, rect.y, rect.width, rect.height];
    });
  });
}

async function scrollFromMargin(page: Page, name: string) {
  const pane = page.getByRole("region", { name, exact: true });
  const before = await snapshot(page);
  if (test.info().project.use.isMobile) {
    await page.evaluate(() => {
      const margin = document.elementFromPoint(5, 240);
      if (!margin) throw new Error("Missing journal margin.");
      for (const [type, clientY] of [
        ["touchstart", 240],
        ["touchmove", 95],
      ] as const) {
        // Mobile WebKit cannot construct native Touch objects in Playwright.
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, "touches", {
          value: [{ clientX: 5, clientY }],
        });
        margin.dispatchEvent(event);
      }
    });
  } else {
    await page.mouse.move(5, 240);
    await page.mouse.wheel(0, 450);
  }
  await expect
    .poll(() => pane.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await snapshot(page)).toEqual(before);
}

test("the overview navigation stays the same size as pages turn, and only Journey entries scroll", async ({
  page,
}) => {
  await page.goto("/demo#home");
  const nav = page.getByRole("navigation", { name: "journal navigation" });
  const buttons = await snapshot(page);
  for (const name of ["mood", "journey"]) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect((await snapshot(page)).slice(3)).toEqual(buttons.slice(3));
  }
  await scrollFromMargin(page, "journal entries");
});

test("scrolling over the margins of an entry leaves the title, arrows, and entry actions fixed", async ({
  page,
}) => {
  const viewport = page.viewportSize();
  if (!viewport)
    throw new Error("A viewport is required to test entry scrolling.");
  await page.setViewportSize({ ...viewport, height: 410 });
  await page.goto("/demo#journey");
  await page
    .getByRole("link", { name: /^mood check-in/ })
    .first()
    .click();
  await expect(
    page.getByRole("region", { name: "entry contents" }),
  ).toBeVisible();
  await scrollFromMargin(page, "entry contents");
  const remove = page.getByRole("button", { name: "delete", exact: true });
  await remove.click();
  const dialog = page.getByRole("alertdialog", { name: "confirm delete." });
  await expect(dialog).toBeFocused();
  await dialog.getByRole("button", { name: "go back", exact: true }).click();
  await expect(remove).toBeFocused();
});
