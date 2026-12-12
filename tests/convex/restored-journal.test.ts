// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type {
  EntryContent,
  JournalEntry,
  JournalWrite,
} from "../../convex/model";
import { contentOf, pendingWrite } from "../../lib/journal/queue";
import { checkContent } from "../../convex/journalRules";
import { demoEntries } from "../../lib/journal/demo";
import {
  descriptionGroups,
  gratitudePrompts,
  originOptions,
  originPrompt,
} from "../../lib/journal/classic-catalog";
import { setup, signIn } from "./environment";

beforeEach(() => {
  vi.stubEnv("CONVEX_CLOUD_URL", "https://testing.convex.cloud");
  vi.stubEnv("SITE_URL", "https://journal.example.invalid");
  vi.stubEnv("SENDER_EMAIL", "mail@example.invalid");
  vi.stubEnv("RESEND_API_KEY", "stubbed");
  vi.stubEnv("MILLIO_TEST_MAILBOX", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const daily: EntryContent = {
  kind: "daily",
  title: "",
  body: "",
  occurredAt: 1_700_000_000_000,
  timeZone: "America/Los_Angeles",
  answers: [
    { prompt: originPrompt("friends", 0), response: "Somebody who listens." },
    { prompt: gratitudePrompts[8], response: "I feel rested." },
  ],
  reflection: {
    origin: ["friends"],
    description: [],
    sleep: 0,
    motivation: 4,
    prepared: false,
    tyPrompt: 8,
    originPromptVersion: 0,
  },
};
const mood: EntryContent = {
  ...daily,
  kind: "mood",
  mood: 1,
  reflection: undefined,
};
it("accepts long completed breathing entries while still requiring safe whole seconds", () => {
  const session: EntryContent = {
    kind: "breathing",
    title: "",
    body: "",
    answers: [],
    timeZone: "UTC",
    occurredAt: 1_700_000_000_000,
    durationSeconds: 90_000,
    paceSeconds: 4,
    breathsPerMinute: 4,
  };
  expect(() => checkContent(session)).not.toThrow();
  for (const durationSeconds of [
    0,
    1.5,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    expect(() => checkContent({ ...session, durationSeconds })).toThrow(
      "INVALID_ENTRY",
    );
  }
});
function put(
  entryId: string,
  baseVersion: number,
  entry: EntryContent,
): JournalWrite {
  return {
    baseVersion,
    entryId,
    operationId: crypto.randomUUID(),
    change: { type: "put", entry },
  };
}

const note: EntryContent = {
  kind: "note",
  title: "",
  body: "A quiet afternoon.\n\nThe rain finally stopped.",
  occurredAt: 1_700_000_000_000,
  timeZone: "UTC",
  answers: [],
};
const sit: EntryContent = {
  ...note,
  kind: "meditation",
  body: "",
  occurredAt: note.occurredAt + 75_000,
  durationSeconds: 75,
};

it("keeps free writing and partial sits in the writer's own journey", async () => {
  const t = setup();
  const { client: alice } = await signIn(t, "writer@example.invalid");
  const { client: bob } = await signIn(t, "reader@example.invalid");
  for (const entry of [note, sit]) {
    const entryId = entry.kind;
    const write = put(entryId, 0, entry);
    expect(await alice.mutation(api.journal.write, write)).toEqual({
      status: "saved",
      version: 1,
    });
    expect(await alice.query(api.journal.get, { entryId })).toMatchObject({
      ...entry,
      entryId,
      version: 1,
    });
    expect(await bob.query(api.journal.get, { entryId })).toBeNull();
  }
  const paginationOpts = { numItems: 10, cursor: null };
  const journey = await alice.query(api.journal.list, { paginationOpts });
  expect(journey.page.map(contentOf)).toEqual([sit, note]);
  expect((await bob.query(api.journal.list, { paginationOpts })).page).toEqual(
    [],
  );
});

it("rejects malformed notes and sits before recording them", async () => {
  const { client } = await signIn(setup(), "shelf@example.invalid");
  for (const entry of [
    { ...note, body: " \n " },
    { ...note, answers: daily.answers },
    { ...note, durationSeconds: 60 },
    { ...sit, durationSeconds: 0 },
    { ...sit, durationSeconds: 1.5 },
    { ...sit, durationSeconds: 86_401 },
    { ...sit, paceSeconds: 4 },
  ]) {
    await expect(
      client.mutation(api.journal.write, put(entry.kind, 0, entry)),
    ).rejects.toThrow("INVALID_ENTRY");
  }
  const journey = await client.query(api.journal.list, {
    paginationOpts: { numItems: 10, cursor: null },
  });
  expect(journey.page).toEqual([]);
});

it("reuses the 2023 catalogs and round-trips every ritual's native controls through the queue, without changing the old wire payload", () => {
  expect(originOptions).toHaveLength(20);
  expect(gratitudePrompts).toHaveLength(22);
  expect(descriptionGroups.flat()).toHaveLength(58);
  for (const topic of originOptions) {
    expect(originPrompt(topic, 0)).toBeTruthy();
    expect(originPrompt(topic, 1)).toBeTruthy();
  }
  const entries = demoEntries(new Date("2026-12-01T15:00:00Z"));
  expect(new Set(entries.map((e) => e.kind)).size).toBe(6);
  for (const entry of entries) {
    const content = contentOf(entry);
    expect(() => checkContent(content)).not.toThrow();
    expect(pendingWrite(entry, "put").request.change).toEqual({
      type: "put",
      entry: content,
    });
    if (["daily", "nightly", "mood"].includes(entry.kind))
      expect(entry.reflection).toBeDefined();
  }
  expect(() =>
    checkContent({
      ...daily,
      reflection: {
        ...daily.reflection,
        origin: ["friends", "friends"],
        description: [],
      },
    }),
  ).toThrow("INVALID_ENTRY");
  expect(() =>
    checkContent({
      ...daily,
      reflection: { ...daily.reflection, origin: [], description: [] },
    }),
  ).toThrow("INVALID_ENTRY");
  const old: JournalEntry = {
    kind: "daily",
    title: "old",
    body: "previous writing",
    answers: [],
    entryId: "past",
    version: 1,
    occurredAt: 1,
    updatedAt: 2,
    timeZone: "UTC",
  };
  expect(Object.keys(contentOf(old))).not.toContain("reflection");
});

it("profiles require a verified owner and native responses, readiness and prompt versions survive retries/older writers", async () => {
  const t = setup();
  const { client: alice } = await signIn(t, "controls@example.invalid");
  const { client: bob } = await signIn(t, "other@example.invalid");
  const ownerId = (await alice.query(api.users.me))?.id;
  if (!ownerId) throw new Error("Missing synthetic owner");
  await expect(
    bob.mutation(api.users.completeProfile, {
      expectedOwnerId: ownerId,
      displayName: "Synthetic",
    }),
  ).rejects.toThrow("OWNER_CHANGED");
  await alice.mutation(api.users.completeProfile, {
    expectedOwnerId: ownerId,
    displayName: "  Synthetic  ",
  });
  await alice.mutation(api.users.completeProfile, {
    expectedOwnerId: ownerId,
    displayName: "Synthetic",
  });
  await alice.mutation(api.users.setMuted, {
    expectedOwnerId: ownerId,
    muted: true,
  });
  expect(await alice.query(api.users.me)).toMatchObject({
    displayName: "Synthetic",
    muted: true,
  });
  expect(await bob.query(api.users.me)).not.toHaveProperty("displayName");
  const original = put("d", 0, daily);
  await alice.mutation(api.journal.write, original);
  expect(await alice.query(api.journal.get, { entryId: "d" })).toMatchObject({
    reflection: daily.reflection,
  });
  if (!daily.reflection) throw new Error("Missing fixture controls");
  await expect(
    alice.mutation(api.journal.write, {
      ...original,
      change: {
        type: "put",
        entry: {
          ...daily,
          reflection: { ...daily.reflection, prepared: true },
        },
      },
    }),
  ).rejects.toThrow("OPERATION_REUSED");
  const { reflection, ...oldClient } = daily;
  await alice.mutation(
    api.journal.write,
    put("d", 1, { ...oldClient, body: "Added with the previous version." }),
  );
  expect(
    (await alice.query(api.journal.get, { entryId: "d" }))?.reflection,
  ).toEqual(reflection);
  const lookup = {
    from: daily.occurredAt,
    to: daily.occurredAt + 1,
    expectedOwnerId: ownerId,
  };
  expect(await alice.query(api.journal.reflectionsOnDay, lookup)).toEqual({
    daily: true,
    nightly: false,
  });
  expect(
    await alice.query(api.journal.reflectionsOnDay, {
      ...lookup,
      from: daily.occurredAt - 1,
      to: daily.occurredAt,
    }),
  ).toEqual({ daily: false, nightly: false });
  await expect(bob.query(api.journal.reflectionsOnDay, lookup)).rejects.toThrow(
    "OWNER_CHANGED",
  );
});

it("recovers native metadata from an earlier migration without replacing subsequently edited prompt text", async () => {
  const t = setup();
  const { client } = await signIn(t, "archive@example.invalid");
  const ownerId = (await client.query(api.users.me))?.id;
  if (!ownerId) throw new Error("Missing synthetic owner");
  await t.run(async (ctx) => {
    const { reflection, ...old } = daily;
    await ctx.db.insert("entries", {
      ...old,
      ownerId,
      entryId: "archive",
      version: 2,
      updatedAt: 2,
      searchText: "historic",
      legacy: JSON.stringify({
        sourceTable: "DayCheckIns",
        row: {
          sleep: 0,
          motivation: 4,
          tyPrompt: 8,
          prepared: false,
          prompt1: "Another time",
        },
        origins: [{ value: "friends" }],
        descriptions: [],
        prompts: [],
      }),
    });
  });
  expect(
    await client.query(api.journal.get, { entryId: "archive" }),
  ).toMatchObject({ reflection: daily.reflection, answers: daily.answers });
});

it("backfills historical moods in bounded batches and reconciles writes on both sides of the cursor", async () => {
  vi.useFakeTimers();
  const t = setup();
  const { client } = await signIn(t, "average@example.invalid");
  const ownerId = (await client.query(api.users.me))?.id;
  if (!ownerId) throw new Error("Missing synthetic owner");
  for (let i = 0; i < 14; i++)
    await client.mutation(
      api.journal.write,
      put(`m-${String(i).padStart(2, "0")}`, 0, mood),
    );
  await client.mutation(api.moodStats.ensure, { expectedOwnerId: ownerId });
  await t.mutation(internal.moodStats.backfill, { ownerId });
  expect(
    await client.query(api.moodStats.lifetime, { expectedOwnerId: ownerId }),
  ).toEqual({ status: "building" });
  await client.mutation(
    api.journal.write,
    put("m-00", 1, { ...mood, mood: 5 }),
  );
  await client.mutation(
    api.journal.write,
    put("m-13", 1, { ...mood, mood: 3 }),
  );
  await client.mutation(
    api.journal.write,
    put("a-new", 0, { ...mood, mood: 2 }),
  );
  await t.mutation(internal.moodStats.backfill, { ownerId });
  expect(
    await client.query(api.moodStats.lifetime, { expectedOwnerId: ownerId }),
  ).toEqual({ status: "ready", count: 15, mean: 7 / 15 });
  const remove: JournalWrite = {
    baseVersion: 2,
    entryId: "m-00",
    operationId: crypto.randomUUID(),
    change: { type: "delete" },
  };
  await client.mutation(api.journal.write, remove);
  await client.mutation(api.journal.write, remove);
  expect(
    await client.query(api.moodStats.lifetime, { expectedOwnerId: ownerId }),
  ).toEqual({ status: "ready", count: 14, mean: 3 / 14 });
  await t.mutation(internal.account.replayEntryErasure, {
    ownerId,
    entryId: "m-13",
    removedAt: Date.now(),
  });
  expect(
    await client.query(api.moodStats.lifetime, { expectedOwnerId: ownerId }),
  ).toEqual({ status: "ready", count: 13, mean: 1 / 13 });
  await client.mutation(api.account.remove, {
    confirmation: "DELETE",
    expectedOwnerId: ownerId,
  });
  for (let i = 0; i < 3; i++)
    await t.mutation(internal.account.purge, { ownerId });
  expect(
    await t.run((ctx) =>
      ctx.db
        .query("moodTotals")
        .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
        .unique(),
    ),
  ).toBeNull();
});

it("keeps bookmarks private, idempotent, and tied to living entries", async () => {
  const t = setup();
  const { client: alice } = await signIn(t, "saved@example.invalid");
  const { client: bob } = await signIn(t, "neighbour@example.invalid");
  const owner = (await alice.query(api.users.me))?.id;
  const neighbour = (await bob.query(api.users.me))?.id;
  if (!owner || !neighbour) throw new Error("Missing owner");
  const entryId = "a-page";
  await alice.mutation(api.journal.write, put(entryId, 0, note));
  const lookup = { expectedOwnerId: owner, entryId };
  const add = { ...lookup, saved: true };
  expect(await alice.query(api.journal.bookmark, lookup)).toBe(false);
  const list = {
    expectedOwnerId: owner,
    paginationOpts: { numItems: 10, cursor: null },
  };
  await expect(bob.mutation(api.journal.setBookmark, add)).rejects.toThrow(
    "OWNER_CHANGED",
  );
  await expect(
    bob.mutation(api.journal.setBookmark, {
      ...add,
      expectedOwnerId: neighbour,
    }),
  ).rejects.toThrow("ENTRY_MISSING");
  await alice.mutation(api.journal.setBookmark, add);
  await alice.mutation(api.journal.setBookmark, add);
  expect(await alice.query(api.journal.bookmark, lookup)).toBe(true);
  await expect(bob.query(api.journal.bookmark, lookup)).rejects.toThrow(
    "OWNER_CHANGED",
  );
  expect(
    await bob.query(api.journal.bookmark, {
      ...lookup,
      expectedOwnerId: neighbour,
    }),
  ).toBe(false);
  expect((await alice.query(api.journal.bookmarks, list)).page).toEqual([
    entryId,
  ]);
  expect(
    (
      await bob.query(api.journal.bookmarks, {
        ...list,
        expectedOwnerId: neighbour,
      })
    ).page,
  ).toEqual([]);
  await alice.mutation(api.journal.setBookmark, { ...add, saved: false });
  expect(await alice.query(api.journal.bookmark, lookup)).toBe(false);
  expect((await alice.query(api.journal.bookmarks, list)).page).toEqual([]);
  await alice.mutation(api.journal.setBookmark, add);
  await alice.mutation(api.journal.write, {
    ...put(entryId, 1, note),
    change: { type: "delete" },
  });
  expect((await alice.query(api.journal.bookmarks, list)).page).toEqual([]);
});

it("seals future letters on the server, releases on schedule and removes them on erasure", async () => {
  const t = setup();
  const { client: alice } = await signIn(t, "future@example.invalid");
  const { client: bob } = await signIn(t, "other@example.invalid");
  const owner = (await alice.query(api.users.me))?.id;
  const neighbour = (await bob.query(api.users.me))?.id;
  if (!owner || !neighbour) throw new Error("Missing owner");
  vi.useFakeTimers();
  const opensAt = Date.now() + 60000;
  const payload = { expectedOwnerId: owner, body: "The trees grew.", opensAt };
  const list = {
    expectedOwnerId: owner,
    paginationOpts: { numItems: 10, cursor: null },
  };
  for (const change of [
    { opensAt: Date.now() },
    { body: " " },
    { body: "a".repeat(5001) },
  ])
    await expect(
      alice.mutation(api.journal.sendLetter, { ...payload, ...change }),
    ).rejects.toThrow("INVALID_LETTER");
  await alice.mutation(api.journal.sendLetter, payload);
  const [sealed] = (await alice.query(api.journal.letters, list)).page;
  expect(sealed).toMatchObject({ opensAt });
  expect(sealed).not.toHaveProperty("body");
  await t.mutation(internal.journal.openLetter, { id: sealed.id });
  await bob.mutation(api.journal.removeLetter, {
    expectedOwnerId: neighbour,
    id: sealed.id,
  });
  expect(
    (
      await bob.query(api.journal.letters, {
        ...list,
        expectedOwnerId: neighbour,
      })
    ).page,
  ).toEqual([]);
  await vi.advanceTimersByTimeAsync(59999);
  expect((await alice.query(api.journal.letters, list)).page).toEqual([sealed]);
  await vi.advanceTimersByTimeAsync(1);
  await t.finishInProgressScheduledFunctions();
  expect((await alice.query(api.journal.letters, list)).page).toEqual([
    { ...sealed, body: payload.body },
  ]);
  await alice.mutation(api.journal.removeLetter, {
    expectedOwnerId: owner,
    id: sealed.id,
  });
  expect((await alice.query(api.journal.letters, list)).page).toEqual([]);
  await alice.mutation(api.journal.sendLetter, {
    ...payload,
    opensAt: Date.now() + 60000,
  });
  await alice.mutation(api.journal.write, put("page", 0, note));
  await alice.mutation(api.journal.setBookmark, {
    expectedOwnerId: owner,
    entryId: "page",
    saved: true,
  });
  await alice.mutation(api.account.remove, {
    expectedOwnerId: owner,
    confirmation: "DELETE",
  });
  await t.mutation(internal.account.purge, { ownerId: owner });
  await vi.advanceTimersByTimeAsync(60000);
  await t.finishInProgressScheduledFunctions();
  expect(await t.run((ctx) => ctx.db.query("letters").first())).toBeNull();
  expect(await t.run((ctx) => ctx.db.query("bookmarks").first())).toBeNull();
  expect(
    await t.run((ctx) => ctx.db.query("exportRevisions").first()),
  ).toBeNull();
});

it("repairs overdue letters after a restore and replays letter removals", async () => {
  const t = setup();
  const { client } = await signIn(t, "restored@example.invalid");
  const ownerId = (await client.query(api.users.me))?.id;
  if (!ownerId) throw new Error("Missing owner");
  const insert = (opensAt: number) =>
    t.run((ctx) =>
      ctx.db.insert("letters", {
        ownerId,
        opensAt,
        open: false,
        body: "The trees grew.",
      }),
    );
  const due = await insert(Date.now() - 1);
  const sealed = await insert(Date.now() + 60000);
  const args = {
    expectedOwnerId: ownerId,
    paginationOpts: { numItems: 10, cursor: null },
  };
  const before = await client.query(api.journal.exportPage, args);
  await client.mutation(api.journal.openOverdue, { expectedOwnerId: ownerId });
  await expect(
    client.query(api.journal.letters, {
      ...args,
      expectedRevision: before.revision,
    }),
  ).rejects.toThrow("EXPORT_CHANGED");
  const rows = (
    await client.query(api.journal.letters, {
      expectedOwnerId: ownerId,
      paginationOpts: { numItems: 10, cursor: null },
    })
  ).page;
  expect(rows.find((row) => row.id === due)?.body).toBe("The trees grew.");
  expect(rows.find((row) => row.id === sealed)).not.toHaveProperty("body");
  const erasure = { ownerId, entryId: `letter:${due}`, removedAt: Date.now() };
  await t.mutation(internal.account.replayEntryErasure, erasure);
  await t.mutation(internal.account.replayEntryErasure, erasure);
  expect(await t.run((ctx) => ctx.db.get("letters", due))).toBeNull();
  expect(await t.run((ctx) => ctx.db.get("letters", sealed))).not.toBeNull();
});

it("invalidates every export stream on concurrent entry, bookmark or letter changes", async () => {
  const t = setup();
  const { client } = await signIn(t, "portable@example.invalid");
  const { client: other } = await signIn(t, "another@example.invalid");
  const ownerId = (await client.query(api.users.me))?.id;
  const neighbour = (await other.query(api.users.me))?.id;
  if (!ownerId || !neighbour) throw new Error("Missing owner");
  vi.useFakeTimers();
  const args = {
    expectedOwnerId: ownerId,
    paginationOpts: { numItems: 1, cursor: null },
  };
  const snapshot = async () => ({
    ...args,
    expectedRevision: (await client.query(api.journal.exportPage, args))
      .revision,
  });
  const checkChange = async (change: () => Promise<unknown>) => {
    const pinned = await snapshot();
    await change();
    await expect(client.query(api.journal.exportPage, pinned)).rejects.toThrow(
      "EXPORT_CHANGED",
    );
    await expect(client.query(api.journal.bookmarks, pinned)).rejects.toThrow(
      "EXPORT_CHANGED",
    );
    await expect(client.query(api.journal.letters, pinned)).rejects.toThrow(
      "EXPORT_CHANGED",
    );
  };
  const send = {
    expectedOwnerId: ownerId,
    opensAt: Date.now() + 1000,
    body: "For tomorrow.",
  };
  await checkChange(() => client.mutation(api.journal.sendLetter, send));
  const sealed = await snapshot();
  const [letter] = (await client.query(api.journal.letters, sealed)).page;
  expect(letter).not.toHaveProperty("body");
  await checkChange(async () => {
    await vi.advanceTimersByTimeAsync(1000);
    await t.finishInProgressScheduledFunctions();
  });
  expect(
    (await client.query(api.journal.letters, await snapshot())).page[0].body,
  ).toBe(send.body);
  await checkChange(() =>
    client.mutation(api.journal.removeLetter, {
      expectedOwnerId: ownerId,
      id: letter.id,
    }),
  );
  const entryId = "memo";
  const save = { expectedOwnerId: ownerId, entryId, saved: true };
  await checkChange(() =>
    client.mutation(api.journal.write, put(entryId, 0, note)),
  );
  await checkChange(() => client.mutation(api.journal.setBookmark, save));
  const pinned = await snapshot();
  // A no-op, an empty repair and another writer's changes must not invalidate our export.
  await client.mutation(api.journal.setBookmark, save);
  await client.mutation(api.journal.openOverdue, { expectedOwnerId: ownerId });
  await other.mutation(api.journal.sendLetter, {
    ...send,
    expectedOwnerId: neighbour,
    opensAt: Date.now() + 1000,
  });
  expect((await client.query(api.journal.bookmarks, pinned)).page).toEqual([
    entryId,
  ]);
  await checkChange(() =>
    client.mutation(api.journal.setBookmark, { ...save, saved: false }),
  );
  await checkChange(() =>
    client.mutation(api.journal.write, put(entryId, 1, note)),
  );
  await checkChange(() =>
    client.mutation(api.journal.write, {
      ...put(entryId, 2, note),
      change: { type: "delete" },
    }),
  );
});
