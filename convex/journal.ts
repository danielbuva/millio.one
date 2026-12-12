import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import {
  buildSearchText,
  entryKind,
  journalEntry,
  journalWrite,
  writeResult,
  type WriteResult,
} from "./model";
import {
  boundedPage,
  checkContent,
  checkId,
  fingerprint,
  publicEntry,
} from "./journalRules";
import { updateTotal } from "./moodStats";
import { requireOwner } from "./ownership";
import {
  advanceExportRevision,
  findBookmark,
  findExportRevision,
} from "./erasureOps";
import { internal } from "./_generated/api";
import { validLetter } from "../lib/journal/letters";

function findEntry(ctx: QueryCtx, ownerId: Id<"users">, entryId: string) {
  return ctx.db
    .query("entries")
    .withIndex("by_ownerId_and_entryId", (q) =>
      q.eq("ownerId", ownerId).eq("entryId", entryId),
    )
    .unique();
}

export const list = query({
  args: {
    expectedOwnerId: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
    kind: v.optional(entryKind),
  },
  returns: paginationResultValidator(journalEntry),
  handler: async (ctx, { expectedOwnerId, paginationOpts, kind }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    const entries = ctx.db.query("entries");
    const indexed = kind
      ? entries.withIndex("by_ownerId_and_kind_and_occurredAt", (q) =>
          q.eq("ownerId", ownerId).eq("kind", kind),
        )
      : entries.withIndex("by_ownerId_and_occurredAt", (q) =>
          q.eq("ownerId", ownerId),
        );
    const result = await indexed
      .order("desc")
      .paginate(boundedPage(paginationOpts));
    return { ...result, page: result.page.map(publicEntry) };
  },
});

// Check both markers in the same transaction as each page, including the
// first bookmark and letter pages. Normal collection views skip this work.
async function exportRevision(
  ctx: QueryCtx,
  ownerId: Id<"users">,
  expectedRevision?: string | null,
) {
  const [latest, extra] = await Promise.all([
    ctx.db
      .query("writeReceipts")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .order("desc")
      .first(),
    findExportRevision(ctx, ownerId),
  ]);
  const revision = extra
    ? `${latest?._id ?? ""}:${extra.version}`
    : (latest?._id ?? null);
  if (expectedRevision !== undefined && expectedRevision !== revision)
    throw new ConvexError("EXPORT_CHANGED");
  return revision;
}

const exportArgs = {
  expectedOwnerId: v.string(),
  expectedRevision: v.optional(v.union(v.string(), v.null())),
  paginationOpts: paginationOptsValidator,
};

export const exportPage = query({
  args: exportArgs,
  returns: paginationResultValidator(journalEntry).extend({
    revision: v.union(v.string(), v.null()),
  }),
  handler: async (
    ctx,
    { expectedOwnerId, expectedRevision, paginationOpts },
  ) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    const revision = await exportRevision(ctx, ownerId, expectedRevision);
    const result = await ctx.db
      .query("entries")
      .withIndex("by_ownerId_and_occurredAt", (q) => q.eq("ownerId", ownerId))
      .order("desc")
      .paginate(boundedPage(paginationOpts));
    return { ...result, page: result.page.map(publicEntry), revision };
  },
});

export const search = query({
  args: {
    expectedOwnerId: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
    text: v.string(),
    kind: v.optional(entryKind),
  },
  returns: paginationResultValidator(journalEntry),
  handler: async (ctx, { expectedOwnerId, paginationOpts, text, kind }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    const phrase = text.trim();
    if (!phrase || phrase.length > 256 || phrase.split(/\s+/).length > 16)
      throw new ConvexError("INVALID_SEARCH");
    const result = await ctx.db
      .query("entries")
      .withSearchIndex("by_text", (q) => {
        const owned = q.search("searchText", phrase).eq("ownerId", ownerId);
        return kind ? owned.eq("kind", kind) : owned;
      })
      .paginate(boundedPage(paginationOpts));
    return { ...result, page: result.page.map(publicEntry) };
  },
});

export const get = query({
  args: { expectedOwnerId: v.optional(v.string()), entryId: v.string() },
  returns: v.union(journalEntry, v.null()),
  handler: async (ctx, { expectedOwnerId, entryId }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    checkId(entryId);
    const entry = await findEntry(ctx, ownerId, entryId);
    return entry ? publicEntry(entry) : null;
  },
});

export const moods = query({
  args: {
    expectedOwnerId: v.optional(v.string()),
    from: v.number(),
    to: v.number(),
  },
  returns: v.object({
    points: v.array(
      v.object({
        entryId: v.string(),
        timeZone: v.string(),
        occurredAt: v.number(),
        mood: v.number(),
      }),
    ),
    truncated: v.boolean(),
  }),
  handler: async (ctx, { expectedOwnerId, from, to }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to <= from)
      throw new ConvexError("INVALID_RANGE");
    const entries = await ctx.db
      .query("entries")
      .withIndex("by_ownerId_and_kind_and_occurredAt", (q) =>
        q
          .eq("ownerId", ownerId)
          .eq("kind", "mood")
          .gte("occurredAt", from)
          .lt("occurredAt", to),
      )
      .order("desc")
      .paginate({
        cursor: null,
        numItems: 101,
        maximumBytesRead: 1_000_000,
        maximumRowsRead: 101,
      });
    return {
      points: entries.page
        .slice(0, 100)
        .reverse()
        .flatMap((e) =>
          e.mood === undefined
            ? []
            : [
                {
                  entryId: e.entryId,
                  timeZone: e.timeZone,
                  occurredAt: e.occurredAt,
                  mood: e.mood,
                },
              ],
        ),
      truncated: !entries.isDone || entries.page.length > 100,
    };
  },
});

export const reflectionsOnDay = query({
  args: { expectedOwnerId: v.string(), from: v.number(), to: v.number() },
  returns: v.object({ daily: v.boolean(), nightly: v.boolean() }),
  handler: async (ctx, { expectedOwnerId, from, to }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    if (
      !Number.isSafeInteger(from) ||
      !Number.isSafeInteger(to) ||
      to <= from ||
      to - from > 26 * 60 * 60 * 1000
    )
      throw new ConvexError("INVALID_RANGE");
    const first = (kind: "daily" | "nightly") =>
      ctx.db
        .query("entries")
        .withIndex("by_ownerId_and_kind_and_occurredAt", (q) =>
          q
            .eq("ownerId", ownerId)
            .eq("kind", kind)
            .gte("occurredAt", from)
            .lt("occurredAt", to),
        )
        .first();
    const [daily, nightly] = await Promise.all([
      first("daily"),
      first("nightly"),
    ]);
    return { daily: !!daily, nightly: !!nightly };
  },
});

export const write = mutation({
  args: journalWrite.fields,
  returns: writeResult,
  handler: async (ctx, args): Promise<WriteResult> => {
    const ownerId = await requireOwner(ctx, args.expectedOwnerId);
    checkId(args.operationId);
    checkId(args.entryId);
    if (!Number.isSafeInteger(args.baseVersion) || args.baseVersion < 0)
      throw new ConvexError("INVALID_ENTRY");
    if (args.change.type === "put") checkContent(args.change.entry);
    const digest = await fingerprint(args);
    const prior = await ctx.db
      .query("writeReceipts")
      .withIndex("by_ownerId_and_operationId", (q) =>
        q.eq("ownerId", ownerId).eq("operationId", args.operationId),
      )
      .unique();
    if (prior) {
      if (prior.fingerprint !== digest)
        throw new ConvexError("OPERATION_REUSED");
      return { status: "saved", version: prior.version };
    }
    const existing = await findEntry(ctx, ownerId, args.entryId);
    if ((existing?.version ?? 0) !== args.baseVersion) {
      return {
        status: "conflict",
        current: existing ? publicEntry(existing) : null,
      };
    }
    if (!existing) {
      // An old device must not recreate a deleted identity, even if it never saw its first save.
      const history = await ctx.db
        .query("entryErasures")
        .withIndex("by_ownerId_and_entryId", (q) =>
          q.eq("ownerId", ownerId).eq("entryId", args.entryId),
        )
        .first();
      if (history || args.change.type === "delete")
        return { status: "conflict", current: null };
    }
    const version = args.baseVersion + 1;
    if (args.change.type === "put") {
      const previous = existing && publicEntry(existing);
      const content = { ...args.change.entry };
      // An offline write from the previous release does not carry native controls.
      if (previous && previous.kind === content.kind) {
        content.reflection ??= previous.reflection;
        content.breathsPerMinute ??= previous.breathsPerMinute;
      }
      if (
        previous &&
        previous.kind !== content.kind &&
        (previous.reflection || previous.breathsPerMinute)
      ) {
        return { status: "conflict", current: previous };
      }
      checkContent(content);
      const entry = {
        ...content,
        ownerId,
        entryId: args.entryId,
        version,
        updatedAt: Date.now(),
        searchText: buildSearchText(content),
      };
      if (existing) {
        await ctx.db.replace("entries", existing._id, {
          ...entry,
          legacy: existing.legacy,
        });
      } else {
        await ctx.db.insert("entries", entry);
      }
    } else if (existing) {
      await ctx.db.delete("entries", existing._id);
      const bookmark = await findBookmark(ctx, ownerId, args.entryId);
      if (bookmark) await ctx.db.delete("bookmarks", bookmark._id);
      await ctx.db.insert("entryErasures", {
        ownerId,
        entryId: args.entryId,
        removedAt: Date.now(),
      });
    }
    await updateTotal(
      ctx,
      ownerId,
      args.entryId,
      existing?.mood,
      args.change.type === "put" ? args.change.entry.mood : undefined,
    );
    await ctx.db.insert("writeReceipts", {
      ownerId,
      operationId: args.operationId,
      entryId: args.entryId,
      fingerprint: digest,
      version,
    });
    return { status: "saved", version };
  },
});

export const bookmarks = query({
  args: exportArgs,
  returns: paginationResultValidator(v.string()),
  handler: async (
    ctx,
    { expectedOwnerId, expectedRevision, paginationOpts },
  ) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    if (expectedRevision !== undefined)
      await exportRevision(ctx, ownerId, expectedRevision);
    const rows = await ctx.db
      .query("bookmarks")
      .withIndex("by_ownerId_and_entryId", (q) => q.eq("ownerId", ownerId))
      .paginate(boundedPage(paginationOpts));
    return { ...rows, page: rows.page.map((row) => row.entryId) };
  },
});

// The entry reader only needs one bit. Avoid fetching the whole saved
// collection when the reader opens an entry outside the bookmarks page.
export const bookmark = query({
  args: { expectedOwnerId: v.string(), entryId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { expectedOwnerId, entryId }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    checkId(entryId);
    return !!(await findBookmark(ctx, ownerId, entryId));
  },
});

export const setBookmark = mutation({
  args: {
    expectedOwnerId: v.string(),
    entryId: v.string(),
    saved: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, { expectedOwnerId, entryId, saved }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    checkId(entryId);
    const existing = await findBookmark(ctx, ownerId, entryId);
    if (saved === !!existing) return;
    if (existing) {
      await ctx.db.delete("bookmarks", existing._id);
    } else {
      if (!(await findEntry(ctx, ownerId, entryId)))
        throw new ConvexError("ENTRY_MISSING");
      await ctx.db.insert("bookmarks", { ownerId, entryId });
    }
    await advanceExportRevision(ctx, ownerId);
  },
});

export const letters = query({
  args: exportArgs,
  returns: paginationResultValidator(
    v.object({
      id: v.id("letters"),
      createdAt: v.number(),
      opensAt: v.number(),
      body: v.optional(v.string()),
    }),
  ),
  handler: async (
    ctx,
    { expectedOwnerId, expectedRevision, paginationOpts },
  ) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    if (expectedRevision !== undefined)
      await exportRevision(ctx, ownerId, expectedRevision);
    const rows = await ctx.db
      .query("letters")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .order("desc")
      .paginate(boundedPage(paginationOpts));
    return {
      ...rows,
      page: rows.page.map(({ _id, _creationTime, opensAt, open, body }) => ({
        id: _id,
        createdAt: _creationTime,
        opensAt,
        ...(open ? { body } : {}),
      })),
    };
  },
});

export const sendLetter = mutation({
  args: { expectedOwnerId: v.string(), body: v.string(), opensAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { expectedOwnerId, body, opensAt }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    if (!validLetter(body, opensAt, Date.now()))
      throw new ConvexError("INVALID_LETTER");
    const id = await ctx.db.insert("letters", {
      ownerId,
      body,
      opensAt,
      open: false,
    });
    // Only an opaque ID enters the scheduled job. Removing the letter or
    // the account before its opening date leaves nothing for it to publish.
    await ctx.scheduler.runAt(opensAt, internal.journal.openLetter, { id });
    await advanceExportRevision(ctx, ownerId);
  },
});

export const openLetter = internalMutation({
  args: { id: v.id("letters") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const letter = await ctx.db.get("letters", id);
    if (!letter || letter.open || Date.now() < letter.opensAt) return;
    await ctx.db.patch("letters", id, { open: true });
    await advanceExportRevision(ctx, letter.ownerId);
  },
});

// A restored backup may lack its scheduled jobs. Repair a bounded batch of
// overdue letters on demand using the server's clock, never a client date.
export const openOverdue = mutation({
  args: { expectedOwnerId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { expectedOwnerId }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    const now = Date.now();
    const due = await ctx.db
      .query("letters")
      .withIndex("by_ownerId_and_open_and_opensAt", (q) =>
        q.eq("ownerId", ownerId).eq("open", false).lte("opensAt", now),
      )
      .order("desc")
      .take(24);
    for (const letter of due)
      await ctx.db.patch("letters", letter._id, { open: true });
    if (due.length) await advanceExportRevision(ctx, ownerId);
    return due.length === 24;
  },
});

export const removeLetter = mutation({
  args: { expectedOwnerId: v.string(), id: v.id("letters") },
  returns: v.null(),
  handler: async (ctx, { expectedOwnerId, id }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    const letter = await ctx.db.get("letters", id);
    if (!letter || letter.ownerId !== ownerId) return;
    await ctx.db.delete("letters", id);
    await advanceExportRevision(ctx, ownerId);
    await ctx.db.insert("entryErasures", {
      ownerId,
      entryId: `letter:${id}`,
      removedAt: Date.now(),
    });
  },
});
