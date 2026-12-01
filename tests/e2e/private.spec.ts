import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { latestLocalLink } from "../convex/mailbox";

test.use({ trace: "off", screenshot: "off", video: "off" });
test.skip(
  process.env.MILLIO_PRIVATE_E2E !== "1",
  "Requires a loopback Convex test mailbox.",
);

async function signIn(page: Page, origin: string, email: string) {
  const old = await latestLocalLink(email);
  await page.goto(new URL("/sign-in", origin).href);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your inbox" }),
  ).toBeVisible();
  let link: string | null = null;
  await expect
    .poll(async () => {
      link = await latestLocalLink(email);
      return Boolean(link && link !== old);
    })
    .toBe(true);
  if (!link) throw new Error("The local testing mailbox was empty.");
  const target = new URL(link);
  if (target.origin !== origin)
    throw new Error("The synthetic link points outside the local app.");
  await page.goto(target.href);
  await expect(page.getByRole("heading", { name: "Today." })).toBeVisible();
}

test("verified email, offline sync, concurrent edits, export, logout, recovery and deletion", async ({
  browser,
  browserName,
  context,
  page,
  baseURL,
}) => {
  test.skip(
    browserName !== "chromium",
    "One isolated desktop account rehearsal.",
  );
  test.setTimeout(120_000);
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1")
    throw new Error("A loopback origin is required.");
  const address = `journal-test-${randomUUID()}@example.invalid`;
  await signIn(page, baseURL, address);
  await page.goto("/account");
  await page.getByLabel("Keep an offline copy").click();
  await expect(page.getByLabel("Keep an offline copy")).toBeEnabled();
  await expect(page.getByLabel("Keep an offline copy")).toBeChecked();
  await page.goto("/journal");
  await expect(
    page.getByText("Your first entry will appear here."),
  ).toBeVisible();
  const other = await browser.newContext({ baseURL });
  try {
    const second = await other.newPage();
    await signIn(second, baseURL, address);
    await second.goto("/journal#history");
    await expect(
      second.getByText(/Your journal is ready for its first page/),
    ).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText(/You’re offline/)).toBeVisible();
    await page.getByRole("button", { name: "Begin daily reflection" }).click();
    await page.getByRole("textbox", { name: /Title/ }).fill("At the shoreline");
    await page
      .getByLabel("What deserves your attention today?")
      .fill("Watch the water for a minute.");
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText(/1 change waiting to sync/)).toBeVisible();
    await expect(
      second.getByRole("link", { name: /At the shoreline/ }),
    ).toHaveCount(0);
    await context.setOffline(false);
    await second.getByRole("link", { name: /At the shoreline/ }).click();
    await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
    await page.getByRole("link", { name: /At the shoreline/ }).click();

    for (const device of [second, page]) {
      await device.getByRole("link", { name: "Edit entry" }).click();
    }
    await page
      .getByRole("textbox", { name: /Title/ })
      .fill("Early light on water");
    await second.getByRole("textbox", { name: /Title/ }).fill("A grey heron");
    await second.getByRole("button", { name: "Done" }).click();
    await expect(
      second.getByRole("link", { name: /A grey heron/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByText("Compare versions").click();
    await expect(
      page.getByText("Early light on water", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("A grey heron", { exact: true }).first(),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Keep mine as a separate entry" })
      .click();
    await expect(
      second.getByRole("link", { name: /Early light on water/ }),
    ).toBeVisible();

    await page.goto("/account");
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download journal" }).click();
    const file = await (await downloaded).path();
    if (!file) throw new Error("The synthetic export did not complete.");
    const data: {
      entries: { title: string; answers: { response: string }[] }[];
    } = JSON.parse(await readFile(file, "utf8"));
    expect(data.entries.map((entry) => entry.title).sort()).toEqual([
      "A grey heron",
      "Early light on water",
    ]);
    expect(
      data.entries.every(
        (entry) =>
          entry.answers[0].response === "Watch the water for a minute.",
      ),
    ).toBe(true);

    await page.getByRole("link", { name: "Back to journal" }).click();
    await page.getByRole("button", { name: "Nightly reflection" }).click();
    await page
      .getByRole("textbox", { name: /Title/ })
      .fill("An unfinished page");
    await expect(page.getByText("Draft saved on this device")).toBeVisible();
    await page.getByRole("link", { name: "Account", exact: true }).click();
    const signOut = page.getByRole("button", { name: "Sign out", exact: true });
    await expect(signOut).toBeDisabled();
    await page
      .getByLabel(/Discard unfinished drafts and pending changes/)
      .check();
    await signOut.click();
    await expect(page).toHaveURL(new URL("/", baseURL).href);
    await page.goto("/journal");
    await expect(page).toHaveURL(/\/sign-in/);
    await signIn(page, baseURL, address);
    await page.goto("/account");
    await expect(page.getByLabel("Keep an offline copy")).not.toBeChecked();
    await page.getByRole("button", { name: /Delete my account/ }).click();
    await page.getByLabel(/Type DELETE/).fill("DELETE");
    await page
      .getByRole("button", { name: "Permanently delete account" })
      .click();
    await expect(page).toHaveURL(new URL("/", baseURL).href);
    await second.goto("/journal");
    await expect(second).toHaveURL(/\/sign-in/);
  } finally {
    await other.close();
  }
});

test("a verified owner can end a session and erase the online account when device cleanup is denied", async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Uses the local synthetic email sink.");
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1")
    throw new Error("Local test app required.");
  const address = `storage-test-${randomUUID()}@example.invalid`;
  await signIn(page, baseURL, address);
  await page.getByRole("button", { name: "Begin daily reflection" }).click();
  await page
    .getByRole("textbox", { name: /Title/ })
    .fill("Synthetic cleanup check");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(
    page.getByRole("link", { name: /Synthetic cleanup check/ }),
  ).toBeVisible();

  async function denyCleanup() {
    await page.evaluate(() => {
      const original = indexedDB.open.bind(indexedDB);
      Object.defineProperty(indexedDB, "open", {
        configurable: true,
        value(name: string, version?: number) {
          if (name === "millio-private-journal-v1")
            throw new DOMException("Storage access denied", "SecurityError");
          return original(name, version);
        },
      });
    });
  }

  await page.goto("/account");
  const offline = page.getByLabel("Keep an offline copy");
  await offline.click();
  await expect(offline).toBeChecked();
  await expect(offline).toBeEnabled();
  await denyCleanup();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  const notice = page.getByRole("heading", {
    name: "This browser couldn’t clear its copy.",
  });
  await expect(notice).toBeFocused();
  await page.getByRole("button", { name: "Keep my session" }).click();
  await expect(notice).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: "Sign out anyway" }).click();
  await expect(
    page.getByRole("heading", { name: "Finish clearing this device." }),
  ).toBeVisible();
  await page.goto("/journal");
  await expect(page).toHaveURL(/\/sign-in/);

  await signIn(page, baseURL, address);
  await expect(
    page.getByRole("link", { name: /Synthetic cleanup check/ }),
  ).toBeVisible();
  await page.goto("/account");
  await expect(offline).toBeChecked();
  await denyCleanup();
  await page.getByRole("button", { name: /Delete my account/ }).click();
  await page.getByLabel(/Type DELETE/).fill("DELETE");
  await page
    .getByRole("button", { name: "Permanently delete account" })
    .click();
  await expect(notice).toBeFocused();
  await page
    .getByRole("button", { name: "Delete online account anyway" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Finish clearing this device." }),
  ).toBeVisible();
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in/);

  await signIn(page, baseURL, address);
  await expect(
    page.getByText("Your first entry will appear here."),
  ).toBeVisible();
  await page.goto("/account");
  await expect(offline).not.toBeChecked();
  await page.getByRole("button", { name: /Delete my account/ }).click();
  await page.getByLabel(/Type DELETE/).fill("DELETE");
  await page
    .getByRole("button", { name: "Permanently delete account" })
    .click();
  await expect(page).toHaveURL(new URL("/", baseURL).href);
});
