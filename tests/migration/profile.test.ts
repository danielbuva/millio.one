// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import { setup, signIn } from "../convex/environment";

beforeEach(() => {
  vi.stubEnv("CONVEX_CLOUD_URL", "https://testing.convex.cloud");
  vi.stubEnv("SITE_URL", "https://journal.example.invalid");
  vi.stubEnv("SENDER_EMAIL", "mail@example.invalid");
  vi.stubEnv("RESEND_API_KEY", "stubbed");
  vi.stubEnv("MILLIO_TEST_MAILBOX", "");
});
afterEach(() => vi.unstubAllEnvs());

async function hash(email: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function verified(t: ReturnType<typeof setup>, email: string) {
  const { client } = await signIn(t, email);
  const owner = await client.query(api.users.me, {});
  if (!owner) throw new Error("Synthetic mailbox verification failed");
  return { ownerId: owner.id, emailDigest: await hash(email), displayName: "Reader", muted: false };
}

it("fills missing preferences only for a currently verified account and can resume", async () => {
  const t = setup();
  const args = await verified(t, "reader@example.invalid");
  await t.run((ctx) => ctx.db.patch("users", args.ownerId, { muted: false }));
  await expect(t.mutation(internal.legacy.applyProfile, args)).resolves.toBe("applied");
  await expect(t.mutation(internal.legacy.applyProfile, args)).resolves.toBe("matched");
  await expect(t.mutation(internal.legacy.applyProfile, { ...args, muted: true })).resolves.toBe("conflict");
  expect(await t.run((ctx) => ctx.db.get("users", args.ownerId))).toMatchObject({ displayName: "Reader", muted: false });

  await t.run((ctx) => ctx.db.patch("users", args.ownerId, { muted: undefined }));
  await expect(t.mutation(internal.legacy.applyProfile, { ...args, displayName: "Other" })).resolves.toBe("conflict");
  expect((await t.run((ctx) => ctx.db.get("users", args.ownerId)))?.muted).toBeUndefined();
  await expect(t.mutation(internal.legacy.applyProfile, args)).resolves.toBe("applied");
});

it("holds cross-owner, unverified, shared demo, deleting and unsupported profiles", async () => {
  const t = setup();
  const args = await verified(t, "reader@example.invalid");
  const other = await verified(t, "second@example.invalid");
  const demo = await verified(t, "demo@user.io");
  const unverified = await t.run((ctx) => ctx.db.insert("users", {}));
  for (const candidate of [{ ...args, ownerId: other.ownerId }, { ...args, ownerId: unverified }, demo]) {
    await expect(t.mutation(internal.legacy.applyProfile, candidate)).resolves.toBe("unverified");
    expect((await t.run((ctx) => ctx.db.get("users", candidate.ownerId)))?.displayName).toBeUndefined();
  }
  for (const displayName of ["", " Reader", "A".repeat(101), "A\nB"]) {
    await expect(t.mutation(internal.legacy.applyProfile, { ...args, displayName })).resolves.toBe("unsupported");
  }
  expect((await t.run((ctx) => ctx.db.get("users", args.ownerId)))?.muted).toBeUndefined();
  await t.run((ctx) => ctx.db.patch("users", args.ownerId, { deleting: true }));
  await expect(t.mutation(internal.legacy.applyProfile, args)).resolves.toBe("unverified");
  await t.run((ctx) => ctx.db.delete("users", args.ownerId));
  await expect(t.mutation(internal.legacy.applyProfile, args)).resolves.toBe("unverified");
});
