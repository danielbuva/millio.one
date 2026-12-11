import { expect, test } from "@playwright/test";
import { choice } from "./ritual";

for (const [theme, background] of [
  ["light", "rgb(255, 255, 255)"],
  ["dim", "rgb(21, 32, 43)"],
]) {
  test(`demo paints ${theme} before hydration and keeps it through hydration`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.addInitScript((value) => {
      localStorage.setItem("theme", value);
      localStorage.setItem("color", "4");
    }, theme);

    // Let the browser paint the real HTML and CSS without a race against React.
    const scripts = Promise.withResolvers<void>();
    await page.route("**/_next/static/**/*.js*", async (route) => {
      await scripts.promise;
      await route.continue();
    });
    try {
      await page.goto("/demo", { waitUntil: "commit" });
      await page.locator("#base").waitFor();
      const frame = await page.evaluate(
        () =>
          new Promise<string[]>((resolve) =>
            requestAnimationFrame(() =>
              resolve(
                ["html", ".millio-theme", "#base"].map(
                  (selector) =>
                    getComputedStyle(
                      document.querySelector(selector) as Element,
                    ).backgroundColor,
                ),
              ),
            ),
          ),
      );
      expect(frame).toEqual([background, background, background]);
      await expect(page.locator(".home-date")).toBeEmpty();
    } finally {
      scripts.resolve();
    }

    await expect(page.locator(".home-date")).not.toBeEmpty();
    await expect(page.locator(`#${theme} > #blue > #base`)).toHaveCSS(
      "background-color",
      background,
    );
    await page.goto("/demo#preferences");
    await expect(choice(page, theme)).toHaveAttribute("aria-pressed", "true");
    await expect(choice(page, "blue")).toHaveAttribute("aria-pressed", "true");
    await choice(page, "black").click();
    await expect(page.locator("html")).toHaveCSS(
      "background-color",
      "rgb(0, 0, 0)",
    );
    await expect(page.locator("#black #base")).toHaveCSS(
      "background-color",
      "rgb(0, 0, 0)",
    );
    expect(errors).toEqual([]);
  });
}
