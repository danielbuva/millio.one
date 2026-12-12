import { expect, test } from "@playwright/test";
import { morningWriting } from "./ritual";

test("a failed draft write blocks navigation and keeps the active question recoverable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (
        (key === "millio.demo.tab.v1" || key === "millio.demo.drafts.v1") &&
        sessionStorage.getItem("test-quota-full") === "yes"
      ) {
        throw new DOMException("Storage full", "QuotaExceededError");
      }
      write.call(this, key, value);
    };
  });
  await page.goto("/demo#morning/check-in");
  await morningWriting(page);
  const field = page.getByRole("textbox");
  const words = "Watching the clouds clear over the hills.";
  await page.evaluate(() => sessionStorage.setItem("test-quota-full", "yes"));
  await field.fill(words);
  await expect(
    page.getByRole("alert").filter({ hasText: /draft could not be saved/i }),
  ).toBeVisible();
  // Browser Back/Forward and typed fragment navigation trigger the same hashchange guard.
  await page.evaluate(() => {
    location.hash = "journey";
  });
  await expect(field).toHaveValue(words);
  await expect(
    page.getByRole("button", { name: "download a copy" }),
  ).toBeVisible();
  await page.evaluate(() => sessionStorage.removeItem("test-quota-full"));
  await page.getByRole("button", { name: "retry draft" }).click();
  await expect(page.getByRole("button", { name: "retry draft" })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(field).toHaveValue(words);
});

test("drafts and saved demo responses stay in their originating tab", async ({
  page,
  context,
  browser,
}) => {
  const marker = "Synthetic-poppy-0186";
  let transmitted = false;
  context.on("request", (r) => {
    if (r.url().includes(marker) || r.postData()?.includes(marker))
      transmitted = true;
  });
  page.on("websocket", (s) =>
    s.on("framesent", ({ payload }) => {
      if (payload.toString().includes(marker)) transmitted = true;
    }),
  );
  await page.goto("/demo#morning/check-in");
  await morningWriting(page);
  const field = page.getByRole("textbox");
  const question = await field.getAttribute("aria-label");
  await field.fill(marker);
  await field.blur();
  await expect(
    page.getByText(/draft saved|saved in this tab/i).first(),
  ).toBeAttached();
  await page.reload();
  await expect(field).toHaveValue(marker);
  expect(await field.getAttribute("aria-label")).toBe(question);
  const isolated = await browser.newContext();
  try {
    const guest = await isolated.newPage();
    await guest.goto(new URL("/demo#morning/check-in", page.url()).href);
    await expect(
      guest.getByRole("heading", { name: /how was your sleep/i }),
    ).toBeVisible();
  } finally {
    await isolated.close();
  }
  expect(transmitted).toBe(false);
});
