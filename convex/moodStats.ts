import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { requireOwner } from "./ownership";

function total(ctx: QueryCtx, ownerId: Id<"users">) {
  return ctx.db
    .query("moodTotals")
    .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
    .unique();
}

async function working(
  ctx: QueryCtx,
  job: Id<"_scheduled_functions"> | undefined,
) {
  if (!job) return false;
  const run = await ctx.db.system.get("_scheduled_functions", job);
  return run?.state.kind === "pending" || run?.state.kind === "inProgress";
}

export const lifetime = query({
  args: { expectedOwnerId: v.string() },
  returns: v.union(
    v.object({ status: v.literal("uninitialized") }),
    v.object({ status: v.literal("building") }),
    v.object({
      status: v.literal("ready"),
      count: v.number(),
      mean: v.union(v.null(), v.number()),
    }),
  ),
  handler: async (ctx, { expectedOwnerId }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    const row = await total(ctx, ownerId);
    if (!row) return { status: "uninitialized" } as const;
    if (!row.ready)
      return (await working(ctx, row.job))
        ? ({ status: "building" } as const)
        : ({ status: "uninitialized" } as const);
    return {
      status: "ready",
      count: row.count,
      mean: row.count ? row.sum / row.count : null,
    } as const;
  },
});

async function initialize(
  ctx: MutationCtx,
  ownerId: Id<"users">,
  rebuild: boolean,
) {
  const previous = await total(ctx, ownerId);
  if (
    previous &&
    !rebuild &&
    (previous.ready || (await working(ctx, previous.job)))
  )
    return;
  const job = await ctx.scheduler.runAfter(0, internal.moodStats.backfill, {
    ownerId,
  });
  if (previous && !rebuild) {
    // A snapshot can contain an unfinished prefix without its scheduled continuation.
    await ctx.db.patch("moodTotals", previous._id, { job });
    return;
  }
  const initial = { ownerId, count: 0, sum: 0, ready: false, through: "", job };
  if (previous) await ctx.db.replace("moodTotals", previous._id, initial);
  else await ctx.db.insert("moodTotals", initial);
}

export const ensure = mutation({
  args: { expectedOwnerId: v.string() },
  returns: v.null(),
  handler: async (ctx, { expectedOwnerId }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    await initialize(ctx, ownerId, false);
  },
});

// A direct operator import bypasses application mutations. Rebuild after a bulk import.
export const rebuild = internalMutation({
  args: { ownerId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { ownerId }) => {
    const user = await ctx.db.get("users", ownerId);
    if (user && !user.deleting) await initialize(ctx, ownerId, true);
  },
});

export const backfill = internalMutation({
  args: { ownerId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { ownerId }) => {
    const row = await total(ctx, ownerId);
    if (!row || row.ready) return;
    // At most twelve full documents per transaction, even for unusually large archives.
    const batch = await ctx.db
      .query("entries")
      .withIndex("by_ownerId_and_kind_and_entryId", (q) =>
        q.eq("ownerId", ownerId).eq("kind", "mood").gt("entryId", row.through),
      )
      .take(12);
    const scores = batch.flatMap((entry) =>
      entry.mood === undefined ? [] : [entry.mood - 1],
    );
    const job =
      batch.length === 12
        ? await ctx.scheduler.runAfter(0, internal.moodStats.backfill, {
            ownerId,
          })
        : undefined;
    await ctx.db.patch("moodTotals", row._id, {
      job,
      count: row.count + scores.length,
      sum: row.sum + scores.reduce((sum, n) => sum + n, 0),
      through: batch.at(-1)?.entryId ?? row.through,
      ready: batch.length < 12,
    });
  },
});

// During a rebuild, writes behind the cursor update the accumulated prefix.
// Writes ahead of the cursor will be observed by a later indexed batch.
export async function updateTotal(
  ctx: MutationCtx,
  ownerId: Id<"users">,
  entryId: string,
  previous: number | undefined,
  next: number | undefined,
) {
  if (previous === next) return;
  const row = await total(ctx, ownerId);
  if (!row || (!row.ready && entryId > row.through)) return;
  const oldScore = previous === undefined ? 0 : previous - 1;
  const newScore = next === undefined ? 0 : next - 1;
  await ctx.db.patch("moodTotals", row._id, {
    count:
      row.count + Number(next !== undefined) - Number(previous !== undefined),
    sum: row.sum + newScore - oldScore,
  });
}
