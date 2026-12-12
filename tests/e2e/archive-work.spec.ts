import { expect, test } from "@playwright/test";

test("narrowing a search keeps existing entry cards rendered", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Every entry card formats its time. Count that work without recording
    // the date, text or ID, or relying on a machine-specific timing threshold.
    const prototype = Intl.DateTimeFormat.prototype;
    const format = Object.getOwnPropertyDescriptor(prototype, "format")?.get;
    if (!format) return;
    const work = { times: 0 };
    Object.defineProperty(window, "archiveWork", { value: work });
    Object.defineProperty(prototype, "format", {
      configurable: true,
      get() {
        const { hour, minute, year } = this.resolvedOptions();
        if (hour && minute && !year) work.times++;
        return format.call(this);
      },
    });
  });
  await page.goto("/demo#search");
  const query = page.getByRole("searchbox", { name: "search entries" });
  const rows = page.locator("a.entry");
  await expect(rows).toHaveCount(17);
  const times = () =>
    page.evaluate(() => Reflect.get(window, "archiveWork").times);
  const initial = await times();
  expect(initial).toBeGreaterThanOrEqual(17);
  await query.pressSequentially("radiator");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("radiator ticks");
  expect(await times()).toBe(initial);
  await page.getByRole("button", { name: "clear filters" }).click();
  await expect(rows).toHaveCount(17);
  expect(await times()).toBeGreaterThan(initial);
});
