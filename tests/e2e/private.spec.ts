import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { latestLocalLink } from "../convex/mailbox";
import {
  choose,
  finishMorning,
  forward,
  morningWriting,
  writeAnswer,
} from "./ritual";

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
  await expect(
    page.getByRole("heading", { name: /good (morning|afternoon|evening)/ }),
  ).toBeVisible();
}

async function eraseSyntheticAccount(page: Page, origin: string) {
  await page.goto("/account");
  await page.getByRole("button", { name: /Delete my account/ }).click();
  await page.getByLabel(/Type DELETE/).fill("DELETE");
  await page
    .getByRole("button", { name: "Permanently delete account" })
    .click();
  await expect(page).toHaveURL(new URL("/", origin).href);
}

// Optional local benchmark. The login flow and account are synthetic. Never
// record a session, screen, URL, or mailbox response in performance evidence.
if (process.env.MILLIO_PRIVATE_PERF === "1") {
  test("timing a returning private journal", async ({ page, baseURL }) => {
    if (baseURL !== "http://127.0.0.1:4317")
      throw new Error("A loopback rehearsal is required.");
    await signIn(page, baseURL, `return-${randomUUID()}@example.invalid`);
    try {
      const samples: number[] = [];
      await page.addInitScript(() => {
        const observer = new MutationObserver(() => {
          if (!document.querySelector(".home-date a")) return;
          observer.disconnect();
          requestAnimationFrame(() => {
            performance.mark("home-ready");
          });
        });
        observer.observe(document, { childList: true, subtree: true });
      });
      for (let i = 0; i < 7; i++) {
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForFunction(
          () => performance.getEntriesByName("home-ready").length > 0,
        );
        samples.push(
          await page.evaluate(() =>
            Math.round(performance.getEntriesByName("home-ready")[0].startTime),
          ),
        );
      }
      console.log("Reload to signed-in home in ms", JSON.stringify(samples));
    } finally {
      await eraseSyntheticAccount(page, baseURL);
    }
  });
}

test("the private journal subscribes on demand to bookmarks, letters and mood data", async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "One isolated subscription rehearsal.");
  test.setTimeout(60_000);
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1")
    throw new Error("A loopback origin is required.");

  // Convex sends an Add with a udfPath for each new subscription. Capture
  // only these fixed names, never arguments, credentials or response data.
  let sawHistory = false;
  const additions: string[] = [];
  page.on("websocket", (socket) => {
    const { hostname, pathname } = new URL(socket.url());
    if (
      !["127.0.0.1", "localhost", "[::1]"].includes(hostname) ||
      !pathname.endsWith("/sync")
    )
      return;
    socket.on("framesent", ({ payload }) => {
      if (
        typeof payload !== "string" ||
        !payload.includes('"type":"ModifyQuerySet"')
      )
        return;
      const names =
        /"udfPath":"(journal:(?:list|bookmarks?|letters|moods)|moodStats:lifetime)"/g;
      for (const [, name] of payload.matchAll(names)) {
        if (name === "journal:list") sawHistory = true;
        else additions.push(name);
      }
    });
  });

  await signIn(page, baseURL, `subscriptions-${randomUUID()}@example.invalid`);
  try {
    // Confirm the observer is live before asserting the zero-query budget.
    await expect.poll(() => sawHistory).toBe(true);
    expect(additions).toEqual([]);
    await page.getByRole("link", { name: /write freely/ }).click();
    await page
      .getByRole("textbox", { name: "write freely" })
      .fill("A local page.");
    await forward(page);
    const read = page.getByRole("link", { name: "read it in your journey" });
    await expect(read).toBeVisible();
    expect(additions).toEqual([]);

    await read.click();
    const bookmark = page.getByRole("button", { name: "bookmark entry" });
    await bookmark.click();
    await expect(bookmark).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "go back" }).click();
    const saved = page.getByRole("link", { name: "bookmarks", exact: true });
    await expect(saved).toBeVisible();
    expect(additions.splice(0)).toEqual(["journal:bookmark"]);

    await saved.click();
    const results = page.getByRole("region", { name: "bookmarks results" });
    const savedPage = results.locator('a[href^="#entry/"]');
    await savedPage.click();
    await expect(bookmark).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "go back" }).click();
    await expect(savedPage).toBeVisible();
    // Reading from the collection should reuse its live bookmark data.
    expect(additions.splice(0)).toEqual(["journal:bookmarks"]);
    await page.getByRole("button", { name: "return to journey" }).click();
    await page.getByRole("link", { name: "letters", exact: true }).click();
    await expect(page.getByLabel(/letter to your future self/)).toBeVisible();
    expect(additions.splice(0)).toEqual(["journal:letters"]);

    await page.getByRole("link", { name: "mood", exact: true }).click();
    const insights = page.getByRole("link", { name: /open insights/ });
    await expect(insights).toContainText("no data yet.");
    expect(additions.splice(0)).toEqual(["moodStats:lifetime"]);
    await insights.click();
    await expect(page.getByText(/no mood check-ins yet/)).toBeVisible();
    expect(additions).toEqual(["journal:moods"]);
  } finally {
    await eraseSyntheticAccount(page, baseURL);
  }
});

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
  const other = await browser.newContext({ baseURL });
  const entryLinks = (view: Page) => view.locator('a[href^="#entry/"]');
  try {
    const second = await other.newPage();
    await signIn(second, baseURL, address);
    await second.goto("/journal#journey");
    await expect(second.getByText("begin your journey.")).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText(/You’re offline/i)).toBeVisible();
    await page.getByRole("link", { name: /morning preparation/i }).click();
    await morningWriting(page);
    await finishMorning(page, "Watching the water.");
    await expect(page.getByText(/change waiting to sync/)).toBeVisible();
    await expect(entryLinks(second)).toHaveCount(0);
    await context.setOffline(false);
    await expect(entryLinks(second)).toHaveCount(1);
    await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
    for (const device of [second, page]) {
      await entryLinks(device).first().click();
      await device.getByRole("link", { name: "edit", exact: true }).click();
      await morningWriting(device);
      await expect(device.getByRole("textbox")).toHaveValue(
        "Watching the water.",
      );
    }
    await writeAnswer(page, "Early light on water.");
    await writeAnswer(second, "A grey heron.");
    await forward(second);
    await expect(
      second.getByRole("heading", { name: "good job!" }),
    ).toBeVisible();
    await forward(second);
    await expect(
      second.getByText("A grey heron.", { exact: true }),
    ).toBeVisible();
    await forward(page);
    await page.getByText("Compare versions").click();
    await expect(
      page.getByText("Early light on water.", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("A grey heron.", { exact: false }).first(),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Keep mine as a separate entry" })
      .click();
    await second.goto("/journal#journey");
    await expect(entryLinks(second)).toHaveCount(2);
    await page.goto("/account");
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download journal" }).click();
    const file = await (await downloaded).path();
    if (!file) throw new Error("The synthetic export did not complete.");
    const data: {
      entries: { title: string; answers: { response: string }[] }[];
    } = JSON.parse(await readFile(file, "utf8"));
    expect(
      data.entries.map((entry) => entry.answers[0].response).sort(),
    ).toEqual(["A grey heron.", "Early light on water."]);
    expect(
      data.entries.every(
        (entry) =>
          entry.answers[1].response ===
          "A kettle warming before the sun comes up.",
      ),
    ).toBe(true);

    await page.goto("/journal#morning/check-in");
    await morningWriting(page);
    await page.getByRole("textbox").fill("An unfinished page.");
    await expect(page.getByText("draft saved on this device")).toBeVisible();
    await page.goto("/account");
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

test("a signed-in writer can keep a page and a short sit and revisit both", async ({
  page,
  baseURL,
}) => {
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1")
    throw new Error("Local test app required.");
  await signIn(page, baseURL, `shelf-${randomUUID()}@example.invalid`);
  const down = page.locator('button[data-page-turn="down"]');
  await page.getByRole("link", { name: /write freely/ }).click();
  const text = "A small boat.\n\nA second boat.";
  await page.getByRole("textbox", { name: "write freely" }).fill(text);
  await forward(page);
  await expect(page.getByText(/page kept\./)).toBeVisible();
  await page.getByRole("link", { name: "mood", exact: true }).click();
  await page.getByRole("button", { name: "sit.", exact: true }).click();
  await page.getByRole("button", { name: "1", exact: true }).click();
  await page.getByRole("button", { name: /begin sitting/ }).click();
  await expect(page.locator(".sit-time")).toHaveText(/^0:5\d$/);
  await page.getByRole("button", { name: /pause,/ }).click();
  await page.getByRole("button", { name: "end session" }).click();
  await expect(page.getByRole("link", { name: "see entry" })).toBeVisible();
  await page.getByRole("button", { name: "return to mood" }).click();
  await page.getByRole("link", { name: /open insights/ }).click();
  await expect(page.locator(".insight-stats dd").nth(1)).toHaveText("2");
  await page.reload();
  await expect(page.locator(".insight-stats dd").nth(1)).toHaveText("2");
  await down.click();
  await page.getByRole("link", { name: "journey", exact: true }).click();
  await expect(
    page.getByRole("link", { name: /meditation.*you sat/ }),
  ).toBeVisible();
  await page.getByRole("link").filter({ hasText: "A small boat." }).click();
  await expect(page.locator(".entry-detail-body > p")).toHaveJSProperty(
    "innerText",
    text,
  );
  const bookmark = page.getByRole("button", { name: "bookmark entry" });
  await bookmark.click();
  await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "go back" }).click();
  await page.getByRole("link", { name: "letters", exact: true }).click();
  await page.getByLabel(/letter to your future self/).fill("A third boat.");
  await page.getByRole("button", { name: "seal letter" }).click();
  await expect(page.getByText(/letter sealed until/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^opens /)).toBeVisible();
  await expect(page.getByText("A third boat.")).toHaveCount(0);
  await page.getByRole("button", { name: "return to journey" }).click();
  await page.getByRole("link", { name: "bookmarks" }).click();
  await expect(
    page.getByRole("link").filter({ hasText: "A small boat." }),
  ).toBeVisible();
  await eraseSyntheticAccount(page, baseURL);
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
  await page.getByRole("link", { name: /morning preparation/i }).click();
  await morningWriting(page);
  await finishMorning(page, "Synthetic cleanup check.");
  await expect(page.locator('a[href^="#entry/"]').first()).toBeVisible();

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
  await page.goto("/journal#journey");
  await page.locator('a[href^="#entry/"]').first().click();
  await expect(
    page.getByText("Synthetic cleanup check.", { exact: true }),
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
  await page.goto("/journal#journey");
  await expect(page.getByText("begin your journey.")).toBeVisible();
  await page.goto("/account");
  await expect(offline).not.toBeChecked();
  await page.getByRole("button", { name: /Delete my account/ }).click();
  await page.getByLabel(/Type DELETE/).fill("DELETE");
  await page
    .getByRole("button", { name: "Permanently delete account" })
    .click();
  await expect(page).toHaveURL(new URL("/", baseURL).href);
});

test("offline insights reuse in-memory mood rows without enabling device storage", async ({
  page,
  baseURL,
  browserName,
  context,
}) => {
  test.skip(browserName !== "chromium", "Uses Chromium offline emulation.");
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1")
    throw new Error("A loopback origin is required.");
  await signIn(page, baseURL, `memory-${randomUUID()}@example.invalid`);
  try {
    await page.goto("/journal#mood/check-in");
    await page.getByRole("button", { name: /good/i }).click();
    await forward(page);
    await choose(page, "calm");
    await choose(page, "nature");
    await writeAnswer(page, "A walk beside a lake.");
    await forward(page);
    await writeAnswer(page, "The wind in the trees.");
    await expect(
      page.getByRole("heading", { name: "good job!" }),
    ).toBeVisible();
    // Reload while still connected to prove the row is authoritative.
    await page.goto("/journal#journey");
    await page.reload();
    await expect(page.locator("a.entry")).toHaveCount(1);
    await context.setOffline(true);
    await expect(page.getByText(/You’re offline/)).toBeVisible();
    await page.getByRole("link", { name: "mood", exact: true }).click();
    await page.locator(".avg-mood").click();
    await expect(page.locator(".insight-dot")).toHaveCount(1);
    await expect(page.getByText(/your latest 1 check-in/)).toBeVisible();
  } finally {
    await context.setOffline(false);
    await eraseSyntheticAccount(page, baseURL);
  }
});
