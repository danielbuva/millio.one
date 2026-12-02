import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { latestLocalLink } from "../convex/mailbox";

test.use({ trace: "off", screenshot: "off", video: "off" });
test.skip(
  process.env.MILLIO_PRIVATE_E2E !== "1",
  "Requires a loopback Convex test mailbox.",
);

async function verifySignup(page: Page, origin: string, email: string) {
  const previous = await latestLocalLink(email);
  await page.goto("/sign-up");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your inbox" }),
  ).toBeVisible();
  let target: URL | undefined;
  await expect
    .poll(async () => {
      const link = await latestLocalLink(email);
      if (!link || link === previous) return false;
      const candidate = new URL(link);
      if (candidate.origin !== origin)
        throw new Error("Expected the loopback test origin.");
      target = candidate;
      return true;
    })
    .toBe(true);
  if (!target) throw new Error("No verified synthetic test link.");
  await page.goto(target.href);
}

test("verified signup preserves the name ritual, existing identity, mute and logout choices", async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "One isolated synthetic account.");
  test.setTimeout(90_000);
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1")
    throw new Error("A loopback origin is required.");
  const email = `profile-${randomUUID()}@example.invalid`;
  await verifySignup(page, baseURL, email);
  const next = page.getByRole("button", { name: "Choose focus" });
  await expect(next).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Your name", exact: true })
    .fill("River");
  await next.click();
  const open = page.getByRole("button", { name: "Open journal" });
  await expect(open).toBeDisabled();
  const focus = page.getByRole("button", { name: "focus", exact: true });
  await focus.click();
  await expect(focus).toHaveAttribute("aria-pressed", "true");
  await open.click();
  await expect(
    page.getByRole("heading", { name: /good .*River/ }),
  ).toBeVisible();

  await page.goto("/journal#you");
  await page.getByRole("button", { name: "mute", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "unmute", exact: true }),
  ).toBeEnabled();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "unmute", exact: true }),
  ).toBeVisible();

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "signed in as River." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "go home", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /good .*River/ }),
  ).toBeVisible();
  await page.goto("/journal#logout");
  await page.getByRole("button", { name: "logout", exact: true }).click();
  await expect(page).toHaveURL(`${baseURL}/`);

  // Asking to sign up again cannot replace an existing verified profile.
  await verifySignup(page, baseURL, email);
  await expect(
    page.getByRole("heading", { name: /good .*River/ }),
  ).toBeVisible();
  await page.goto("/account");
  await page.getByRole("button", { name: "Delete my account…" }).click();
  await page.getByLabel(/Type DELETE/).fill("DELETE");
  await page
    .getByRole("button", { name: "Permanently delete account" })
    .click();
  await expect(page).toHaveURL(`${baseURL}/`);
});
