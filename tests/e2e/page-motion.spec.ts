import { expect, type Locator, test } from "@playwright/test";

async function swipe(target: Locator, dx: number, dy: number) {
  // Mobile WebKit cannot construct Touch instances in Playwright. Dispatch
  // the same coordinates through the real touch listeners on each page.
  await target.evaluate(
    (node, [dx, dy]) => {
      for (const type of ["touchstart", "touchmove", "touchend"]) {
        const point = {
          clientX: innerWidth / 2 + (type === "touchstart" ? 0 : dx),
          clientY: innerHeight / 2 + (type === "touchstart" ? 0 : dy),
        };
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperties(event, {
          touches: { value: type === "touchend" ? [] : [point] },
          changedTouches: { value: [point] },
        });
        node.dispatchEvent(event);
      }
    },
    [dx, dy],
  );
}

test("swipes turn the journal and open contextual pages without submitting writing", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/demo#home");
  const date = page.locator(".home-date a");
  const heading = page.getByRole("heading", { level: 1 });
  const score = page.locator(".avg-mood");
  await expect(date).toBeVisible();
  await swipe(heading, -95, 0);
  await expect(score).toBeVisible();
  await swipe(heading, 0, 95);
  await expect(heading).toHaveText("sit.");
  await swipe(heading, 0, -95);
  await expect(score).toBeVisible();
  await swipe(heading, 95, 0);
  await expect(date).toBeVisible();
  await swipe(heading, 0, -95);
  const writing = page.getByRole("textbox", { name: "write freely" });
  await writing.fill("the shape of the clouds");
  await swipe(writing, 0, 100);
  await swipe(writing, -100, 0);
  await expect(page).toHaveURL(/#write$/);
  await expect(writing).toHaveValue("the shape of the clouds");
  await expect(writing).toBeFocused();
});

test("a long journey yields to scrolling until the next swipe at its edge", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/demo#journey");
  const pane = page.getByRole("region", { name: "journal entries" });
  await expect(pane.locator(".entry").first()).toBeVisible();
  await swipe(pane, 0, -100);
  await expect(page).toHaveURL(/#journey$/);
  await pane.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  await swipe(pane, 0, -100);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("calendar.");
});

test("native page turns animate both snapshots and release them afterwards", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/demo#home");
  await expect(page.locator(".home-date a")).toBeVisible();
  test.skip(
    !(await page.evaluate(() => "startViewTransition" in document)),
    "Browser uses the one-page fallback.",
  );
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (options) => {
      const transition = start(options);
      void transition.ready.then(() => {
        const root = document.documentElement;
        const incoming = getComputedStyle(
          root,
          "::view-transition-new(millio-content)",
        );
        root.dataset.offset = incoming.getPropertyValue("--paper-y").trim();
        root.dataset.snapshots = ["old", "new"]
          .map(
            (side) =>
              getComputedStyle(
                root,
                `::view-transition-${side}(millio-content)`,
              ).animationName,
          )
          .join(" ");
      });
      return transition;
    };
  });
  await page.locator(".home-date a").click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute(
    "data-snapshots",
    "paper-exit paper-enter",
  );
  await expect(html).not.toHaveAttribute("data-paper-motion");
  await expect(html).toHaveAttribute("data-offset", "-100%");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("write.");
});
