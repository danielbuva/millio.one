import { expect, test } from "@playwright/test";

test("a failed device write keeps the latest draft in its editor until storage recovers", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (
        sessionStorage.getItem("test-quota-full") === "yes" &&
        key === "millio.demo.tab.v1"
      ) {
        throw new DOMException("Storage full", "QuotaExceededError");
      }
      write.call(this, key, value);
    };
  });
  await page.goto("/demo#nightly");
  const field = page.getByLabel("What stayed with you today?");
  const words = "Watching the clouds clear over the hills.";
  await page.evaluate(() => sessionStorage.setItem("test-quota-full", "yes"));
  await field.fill(words);
  await expect(
    page.getByText("Draft storage failed. Keep this page open."),
  ).toBeVisible();
  await page.getByRole("link", { name: "History", exact: true }).click();
  await expect(field).toHaveValue(words);
  await expect(
    page.getByRole("button", { name: "Download draft" }),
  ).toBeVisible();
  await page.evaluate(() => sessionStorage.removeItem("test-quota-full"));
  await page.getByRole("button", { name: "Retry draft save" }).click();
  await expect(page.getByText("Draft saved in this tab")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(
    page.getByRole("link", { name: new RegExp(words) }),
  ).toBeVisible();
});
