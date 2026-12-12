import { expect, test } from "@playwright/test";

test("typing keeps navigation subscribed once and scroll handlers passive", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const work = { keyAdds: 0, keyRemoves: 0, passive: 0, blocking: 0 };
    Object.defineProperty(window, "navigationWork", { value: work });
    const events = EventTarget.prototype;
    events.addEventListener = new Proxy(events.addEventListener, {
      apply(target, receiver, args) {
        const [type, , options] = args;
        if (receiver === document && type === "keydown") work.keyAdds++;
        if (receiver === window && (type === "touchmove" || type === "wheel")) {
          if (options?.passive === true) work.passive++;
          if (options?.passive === false) work.blocking++;
        }
        return Reflect.apply(target, receiver, args);
      },
    });
    events.removeEventListener = new Proxy(events.removeEventListener, {
      apply(target, receiver, args) {
        if (receiver === document && args[0] === "keydown") work.keyRemoves++;
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  await page.goto("/demo#write");
  const writing = page.getByRole("textbox", { name: "write freely" });
  await expect(writing).toBeVisible();
  const counts = () =>
    page.evaluate(() => Reflect.get(window, "navigationWork"));
  await expect
    .poll(async () => (await counts()).passive)
    .toBeGreaterThanOrEqual(2);
  const before = await counts();
  expect(before.blocking).toBe(0);

  const line = "the morning light crossed the floor.";
  await writing.pressSequentially(line);
  await writing.press("ArrowRight");
  await expect(writing).toHaveValue(line);
  expect(await counts()).toEqual(before);

  // The same listener must see that a previously blank page can now be kept.
  await page.locator("body").click({ position: { x: 2, y: 2 } });
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(/page kept\./)).toBeVisible();
  await expect(writing).toHaveValue("");
});
