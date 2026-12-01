// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { EntryContent, JournalWrite } from "../../convex/model";
import { requestLink, setup, signIn } from "./environment";

beforeEach(() => {
  vi.stubEnv("CONVEX_CLOUD_URL", "https://testing.convex.cloud");
  vi.stubEnv("SITE_URL", "https://journal.example.invalid");
  vi.stubEnv("SENDER_EMAIL", "mail@example.invalid");
  vi.stubEnv("RESEND_API_KEY", "stubbed");
  vi.stubEnv("MILLIO_TEST_MAILBOX", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const page = { numItems: 10, cursor: null };
const entry: EntryContent = {
  title: "Look up",
  body: "A synthetic bluebird",
  kind: "daily",
  answers: [{ prompt: "Where?", response: "In the garden" }],
  occurredAt: Date.UTC(2023, 6, 20),
  timeZone: "America/Los_Angeles",
};
function put(
  entryId = "shared-key",
  baseVersion = 0,
  content = entry,
  operationId = crypto.randomUUID(),
): JournalWrite {
  return {
    entryId,
    operationId,
    baseVersion,
    change: { type: "put", entry: content },
  };
}

describe("verified mailbox and isolated journals", () => {
  it("requires the browser secret, rejects replay and signs a returning mailbox into its original journal", async () => {
    const t = setup();
    const alice = await signIn(t, "alice@example.invalid");
    const first = await alice.client.query(api.users.me);
    expect(first?.id).toBeTruthy();
    expect(
      (
        await t
          .withRequestMetadata({ ip: "192.0.2.44" })
          .mutation(api.auth.signInWithEmailMagicLink, alice.args)
      ).status,
    ).toBe("error");
    const next = await requestLink(t, "alice@example.invalid");
    expect(
      (
        await t
          .withRequestMetadata({ ip: "192.0.2.44" })
          .mutation(api.auth.signInWithEmailMagicLink, {
            ...next,
            browserSecret: "another-browser",
          })
      ).status,
    ).toBe("error");
    const recovered = await t
      .withRequestMetadata({ ip: "192.0.2.44" })
      .mutation(api.auth.signInWithEmailMagicLink, next);
    expect(recovered.status === "complete" && recovered.tokens.userId).toBe(
      first?.id,
    );
    await t.mutation(api.auth.signOut, {
      refreshToken: alice.tokens.refreshToken,
    });
    await expect(
      alice.client.query(api.journal.list, { paginationOpts: page }),
    ).rejects.toThrow("AUTH_REQUIRED");
  });

  it("isolates identical entry keys across users, history, read/write, search, mood statistics and export pages", async () => {
    const t = setup();
    const alice = (await signIn(t, "alice@example.invalid")).client;
    const bob = (await signIn(t, "bob@example.invalid")).client;
    const mood: EntryContent = { ...entry, mood: 4, kind: "mood" };
    await alice.mutation(api.journal.write, put("shared-key", 0, mood));
    const find = { text: "bluebird", paginationOpts: page };
    expect(
      await bob.query(api.journal.get, { entryId: "shared-key" }),
    ).toBeNull();
    expect(
      (await bob.query(api.journal.list, { paginationOpts: page })).page,
    ).toEqual([]);
    expect((await bob.query(api.journal.search, find)).page).toEqual([]);
    const range = { from: entry.occurredAt, to: entry.occurredAt + 1 };
    expect((await bob.query(api.journal.moods, range)).points).toEqual([]);
    expect((await alice.query(api.journal.search, find)).page).toHaveLength(1);
    expect((await alice.query(api.journal.moods, range)).points).toEqual([
      {
        entryId: "shared-key",
        timeZone: mood.timeZone,
        occurredAt: mood.occurredAt,
        mood: 4,
      },
    ]);
    expect(await bob.mutation(api.journal.write, put("shared-key", 1))).toEqual(
      { status: "conflict", current: null },
    );
    const aliceId = (await alice.query(api.users.me))?.id;
    await expect(
      bob.mutation(api.journal.write, { ...put(), expectedOwnerId: aliceId }),
    ).rejects.toThrow("OWNER_CHANGED");
    await expect(
      bob.query(api.journal.list, {
        paginationOpts: page,
        expectedOwnerId: aliceId,
      }),
    ).rejects.toThrow("OWNER_CHANGED");
    await bob.mutation(
      api.journal.write,
      put("shared-key", 0, { ...entry, title: "Different journal" }),
    );
    expect(
      (await alice.query(api.journal.get, { entryId: "shared-key" }))?.title,
    ).toBe(entry.title);
    expect(
      (await bob.query(api.journal.get, { entryId: "shared-key" }))?.title,
    ).toBe("Different journal");
    await expect(t.query(api.journal.search, find)).rejects.toThrow(
      "AUTH_REQUIRED",
    );
  });

  it("handles retries, concurrent revision conflicts, deletion and stale-device replay", async () => {
    const t = setup();
    const { client } = await signIn(t, "alice@example.invalid");
    const create = put();
    const update = put("shared-key", 1, { ...entry, body: "Second draft" });
    expect(await client.mutation(api.journal.write, create)).toEqual({
      status: "saved",
      version: 1,
    });
    expect(await client.mutation(api.journal.write, update)).toEqual({
      status: "saved",
      version: 2,
    });
    expect(await client.mutation(api.journal.write, create)).toEqual({
      status: "saved",
      version: 1,
    });
    await expect(
      client.mutation(api.journal.write, {
        ...update,
        operationId: create.operationId,
      }),
    ).rejects.toThrow("OPERATION_REUSED");
    const conflict = await client.mutation(
      api.journal.write,
      put("shared-key", 1),
    );
    expect(conflict.status === "conflict" && conflict.current?.body).toBe(
      "Second draft",
    );
    const del: JournalWrite = {
      ...create,
      operationId: crypto.randomUUID(),
      baseVersion: 2,
      change: { type: "delete" },
    };
    expect(await client.mutation(api.journal.write, del)).toEqual({
      status: "saved",
      version: 3,
    });
    expect(await client.mutation(api.journal.write, del)).toEqual({
      status: "saved",
      version: 3,
    });
    expect(await client.mutation(api.journal.write, put())).toEqual({
      status: "conflict",
      current: null,
    });
    expect(
      await client.query(api.journal.get, { entryId: "shared-key" }),
    ).toBeNull();
    await expect(
      client.mutation(
        api.journal.write,
        put("bad", 0, { ...entry, timeZone: "No/Such_Zone" }),
      ),
    ).rejects.toThrow("INVALID_ENTRY");
  });

  it("pins every export page to one revision and replays entry erasures on a quarantined restore", async () => {
    const t = setup();
    const { client } = await signIn(t, "restore@example.invalid");
    const ownerId = (await client.query(api.users.me))?.id;
    if (!ownerId) throw new Error("Missing fixture owner");
    await client.mutation(api.journal.write, put());
    const snapshot = await t.run((ctx) => ctx.db.query("entries").first());
    if (!snapshot) throw new Error("Missing synthetic snapshot");
    const first = await client.query(api.journal.exportPage, {
      expectedOwnerId: ownerId,
      paginationOpts: page,
    });
    await client.mutation(api.journal.write, {
      ...put(),
      baseVersion: 1,
      change: { type: "delete" },
    });
    await expect(
      client.query(api.journal.exportPage, {
        expectedOwnerId: ownerId,
        expectedRevision: first.revision,
        paginationOpts: page,
      }),
    ).rejects.toThrow("EXPORT_CHANGED");
    const receipt = (
      await t.query(internal.account.entryErasures, { paginationOpts: page })
    ).page[0];
    expect(receipt.entryId).toBe(snapshot.entryId);
    // Simulate a restore of the entry data from before deletion.
    const { _id, _creationTime, ...stored } = snapshot;
    await t.run((ctx) => ctx.db.insert("entries", stored));
    await t.mutation(internal.account.replayEntryErasure, receipt);
    await t.mutation(internal.account.replayEntryErasure, receipt);
    expect(
      await client.query(api.journal.get, { entryId: receipt.entryId }),
    ).toBeNull();
    expect((await client.mutation(api.journal.write, put())).status).toBe(
      "conflict",
    );
    await client.mutation(api.account.remove, {
      expectedOwnerId: ownerId,
      confirmation: "DELETE",
    });
    const accountReceipt = (
      await t.query(internal.account.erasures, { paginationOpts: page })
    ).page[0];
    expect(accountReceipt.ownerId).toBe(ownerId);
    await t.mutation(internal.account.replayErasure, accountReceipt);
    await t.mutation(internal.account.purge, { ownerId });
    expect(
      (await t.query(internal.account.entryErasures, { paginationOpts: page }))
        .page,
    ).toHaveLength(0);
    expect(
      (await t.query(internal.account.erasures, { paginationOpts: page })).page,
    ).toHaveLength(1);
  });

  it("expires unused links after ten minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const t = setup();
      const args = await requestLink(t, "expired@example.invalid");
      vi.setSystemTime(Date.now() + 601_000);
      const result = await t
        .withRequestMetadata({ ip: "192.0.2.44" })
        .mutation(api.auth.signInWithEmailMagicLink, args);
      expect(result.status).toBe("error");
    } finally {
      vi.useRealTimers();
    }
  });

  it("orders historical dates, paginates exports, revokes all sessions and removes owned data", async () => {
    const t = setup();
    const alice = (await signIn(t, "alice@example.invalid")).client;
    const secondDevice = (await signIn(t, "alice@example.invalid")).client;
    const bob = (await signIn(t, "bob@example.invalid")).client;
    const ownerId = (await alice.query(api.users.me))?.id;
    if (!ownerId) throw new Error("Missing fixture owner");
    await bob.mutation(api.journal.write, put("b"));
    for (let i = 0; i < 13; i++) {
      await alice.mutation(
        api.journal.write,
        put(`entry-${i}`, 0, { ...entry, occurredAt: entry.occurredAt + i }),
      );
    }
    const first = await alice.query(api.journal.list, {
      paginationOpts: { numItems: 5, cursor: null },
    });
    const next = await alice.query(api.journal.list, {
      paginationOpts: { numItems: 10, cursor: first.continueCursor },
    });
    expect([...first.page, ...next.page].map((e) => e.entryId)).toEqual(
      Array.from({ length: 13 }, (_, i) => `entry-${12 - i}`),
    );
    await expect(
      bob.mutation(api.account.remove, {
        confirmation: "DELETE",
        expectedOwnerId: ownerId,
      }),
    ).rejects.toThrow("OWNER_CHANGED");
    await alice.mutation(api.account.remove, {
      confirmation: "DELETE",
      expectedOwnerId: ownerId,
    });
    expect(await secondDevice.query(api.users.me)).toBeNull();
    // Deterministically exercise the scheduled batched eraser and its retry after completion.
    for (let i = 0; i < 3; i++)
      await t.mutation(internal.account.purge, { ownerId });
    expect(await t.run((ctx) => ctx.db.get("users", ownerId))).toBeNull();
    expect(
      await t.run((ctx) =>
        ctx.db
          .query("writeReceipts")
          .withIndex("by_ownerId_and_entryId", (q) => q.eq("ownerId", ownerId))
          .first(),
      ),
    ).toBeNull();
    expect(
      (await bob.query(api.journal.list, { paginationOpts: page })).page,
    ).toHaveLength(1);
    const fresh = (await signIn(t, "alice@example.invalid")).client;
    expect(
      (await fresh.query(api.journal.list, { paginationOpts: page })).page,
    ).toHaveLength(0);
  });
});
