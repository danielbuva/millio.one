import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation } from "./_generated/server";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { internalQuery } from "./_generated/server";
import { boundedPage } from "./journalRules";
import { updateTotal } from "./moodStats";
import {
  advanceExportRevision,
  eraseAccount,
  findBookmark,
  findExportRevision,
} from "./erasureOps";
import { requireOwner } from "./ownership";

export const remove = mutation({
  args: { expectedOwnerId: v.string(), confirmation: v.literal("DELETE") },
  returns: v.null(),
  handler: async (ctx, { expectedOwnerId }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    await eraseAccount(ctx, ownerId, Date.now());
  },
});

// Admission is closed transactionally in remove(). Each batch fits comfortably in Convex's
// document/byte limits even with long entries. A failed job can safely be retried by an operator.
export const purge = internalMutation({
  args: { ownerId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { ownerId }) => {
    if (!(await ctx.db.get("users", ownerId))?.deleting) return;
    const entries = await ctx.db
      .query("entries")
      .withIndex("by_ownerId_and_entryId", (q) => q.eq("ownerId", ownerId))
      .take(12);
    for (const entry of entries) await ctx.db.delete("entries", entry._id);
    const letters = await ctx.db
      .query("letters")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
      .take(24);
    for (const letter of letters) await ctx.db.delete("letters", letter._id);
    const bookmarks = await ctx.db
      .query("bookmarks")
      .withIndex("by_ownerId_and_entryId", (q) => q.eq("ownerId", ownerId))
      .take(100);
    for (const bookmark of bookmarks)
      await ctx.db.delete("bookmarks", bookmark._id);
    const receipts = await ctx.db
      .query("writeReceipts")
      .withIndex("by_ownerId_and_entryId", (q) => q.eq("ownerId", ownerId))
      .take(100);
    for (const receipt of receipts)
      await ctx.db.delete("writeReceipts", receipt._id);
    const erasures = await ctx.db
      .query("entryErasures")
      .withIndex("by_ownerId_and_entryId", (q) => q.eq("ownerId", ownerId))
      .take(100);
    for (const erasure of erasures)
      await ctx.db.delete("entryErasures", erasure._id);
    if (
      entries.length === 12 ||
      letters.length === 24 ||
      bookmarks.length === 100 ||
      receipts.length === 100 ||
      erasures.length === 100
    ) {
      await ctx.scheduler.runAfter(0, internal.account.purge, { ownerId });
    } else {
      const totals = await ctx.db
        .query("moodTotals")
        .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
        .unique();
      if (totals) await ctx.db.delete("moodTotals", totals._id);
      const revision = await findExportRevision(ctx, ownerId);
      if (revision) await ctx.db.delete("exportRevisions", revision._id);
      await ctx.db.delete("users", ownerId);
    }
  },
});

// A backup operator exports these two small receipt streams outside the journal deployment.
// Reapply them to an isolated restore before it is reachable from the application.
const accountReceipt = v.object({
  ownerId: v.id("users"),
  removedAt: v.number(),
});
const entryReceipt = accountReceipt.extend({ entryId: v.string() });

export const erasures = internalQuery({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(accountReceipt),
  handler: async (ctx, { paginationOpts }) => {
    const result = await ctx.db
      .query("accountErasures")
      .paginate(boundedPage(paginationOpts));
    return {
      ...result,
      page: result.page.map(({ ownerId, removedAt }) => ({
        ownerId,
        removedAt,
      })),
    };
  },
});

export const entryErasures = internalQuery({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(entryReceipt),
  handler: async (ctx, { paginationOpts }) => {
    const result = await ctx.db
      .query("entryErasures")
      .paginate(boundedPage(paginationOpts));
    return {
      ...result,
      page: result.page.map(({ ownerId, entryId, removedAt }) => ({
        ownerId,
        entryId,
        removedAt,
      })),
    };
  },
});

export const replayErasure = internalMutation({
  args: accountReceipt.fields,
  returns: v.null(),
  handler: async (ctx, { ownerId, removedAt }) => {
    await eraseAccount(ctx, ownerId, removedAt);
  },
});

export const replayEntryErasure = internalMutation({
  args: entryReceipt.fields,
  returns: v.null(),
  handler: async (ctx, receipt) => {
    const { ownerId, entryId } = receipt;
    const user = await ctx.db.get("users", ownerId);
    if (!user || user.deleting) return;
    const old = await ctx.db
      .query("entryErasures")
      .withIndex("by_ownerId_and_entryId", (q) =>
        q.eq("ownerId", ownerId).eq("entryId", entryId),
      )
      .unique();
    if (!old) await ctx.db.insert("entryErasures", receipt);
    // A colon cannot appear in an entry ID. Letter removals travel with the
    // same backup erasure stream without carrying any writing.
    if (entryId.startsWith("letter:")) {
      const id = ctx.db.normalizeId("letters", entryId.slice("letter:".length));
      const letter = id && (await ctx.db.get("letters", id));
      if (letter && letter.ownerId === ownerId) {
        await ctx.db.delete("letters", letter._id);
        await advanceExportRevision(ctx, ownerId);
      }
      return;
    }
    const bookmark = await findBookmark(ctx, ownerId, entryId);
    if (bookmark) await ctx.db.delete("bookmarks", bookmark._id);
    const entry = await ctx.db
      .query("entries")
      .withIndex("by_ownerId_and_entryId", (q) =>
        q.eq("ownerId", ownerId).eq("entryId", entryId),
      )
      .unique();
    if (entry) {
      await updateTotal(ctx, ownerId, entryId, entry.mood, undefined);
      await ctx.db.delete("entries", entry._id);
    }
    if (entry || bookmark) await advanceExportRevision(ctx, ownerId);
  },
});
