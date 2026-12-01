import { expect, test } from "@playwright/test";
import { checkAccessibility, checkWidth } from "./accessibility";

test("write, revise, search and delete a guided reflection", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Begin daily reflection" }).click();
  await page.getByRole("textbox", { name: /title/i }).fill("The train window");
  await page
    .getByLabel("What deserves your attention today?")
    .fill("Light over the hills.");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("link", { name: /The train window/ }).click();
  await expect(
    page.getByText("Light over the hills.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Edit entry" }).click();
  await page.getByRole("textbox", { name: /title/i }).fill("The open window");
  await page.getByRole("button", { name: "Done" }).click();
  await page
    .getByRole("searchbox", { name: "Search entries" })
    .fill("open window");
  await page
    .getByRole("combobox", { name: "Filter by entry type" })
    .selectOption("nightly");
  await expect(page.getByText(/No entries match/)).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filter by entry type" })
    .selectOption("daily");
  await page.getByRole("link", { name: /The open window/ }).click();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await page.getByRole("button", { name: "Keep entry" }).click();
  await expect(
    page.getByRole("heading", { name: "The open window" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete entry" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByRole("heading", { name: "History." })).toBeVisible();
  await page.reload();
  await expect(page.locator('a[href^="#entry/"]').first()).toBeVisible();
  await expect(page.getByRole("link", { name: /The open window/ })).toHaveCount(
    0,
  );
});

test("a recovered draft keeps the prompt and text, with no transmission of demo content", async ({
  page,
  context,
  browser,
}) => {
  const marker = "Synthetic-poppy-draft-1626";
  let transmitted = false;
  context.on("request", (request) => {
    if (request.url().includes(marker) || request.postData()?.includes(marker))
      transmitted = true;
  });
  page.on("websocket", (socket) => {
    socket.on("framesent", ({ payload }) => {
      if (payload.toString().includes(marker)) transmitted = true;
    });
  });
  await page.goto("/demo");
  await page.getByRole("button", { name: "Nightly reflection" }).click();
  await page.getByRole("textbox", { name: /Title/ }).fill(marker);
  await page
    .getByLabel("What stayed with you today?")
    .fill("The first star above the trees.");
  await expect(page.getByText("Draft saved on this device")).toBeVisible();
  await page.goto("/demo");
  await page.getByRole("link", { name: new RegExp(marker) }).click();
  await expect(page.getByLabel("What stayed with you today?")).toHaveValue(
    "The first star above the trees.",
  );
  await page.getByRole("button", { name: "Done" }).click();
  await expect(
    page.getByRole("link", { name: new RegExp(marker) }),
  ).toBeVisible();
  const separate = await browser.newContext();
  try {
    const isolated = await separate.newPage();
    await isolated.goto(new URL("/demo#history", page.url()).href);
    await expect(isolated.locator('a[href^="#entry/"]').first()).toBeVisible();
    await expect(
      isolated.getByRole("link", { name: new RegExp(marker) }),
    ).toHaveCount(0);
  } finally {
    await separate.close();
  }
  expect(transmitted).toBe(false);
});

test("a quick mood check-in remains readable and keyboard selectable", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Mood check-in" }).click();
  const good = page.getByRole("radio", { name: "Good", exact: true });
  await good.focus();
  await page.keyboard.press("Space");
  await expect(good).toBeChecked();
  await checkAccessibility(page);
  await checkWidth(page);
  await page
    .getByRole("textbox", { name: /title/i })
    .fill("After the long walk");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("link", { name: /After the long walk/ }).click();
  await expect(page.getByText("Feeling good", { exact: true })).toBeVisible();
});
