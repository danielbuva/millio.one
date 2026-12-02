import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export async function checkAccessibility(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const problems = result.violations.map(({ id, nodes }) => ({
    rule: id,
    elements: nodes.map((node) => node.target),
  }));
  expect(problems, "WCAG A/AA issues detected by axe").toEqual([]);
}

export async function checkWidth(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow, "page requires horizontal scrolling").toBeLessThanOrEqual(1);
}
