import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

export async function eraseAccount(
  ctx: MutationCtx,
  ownerId: Id<"users">,
  removedAt: number,
) {
  const receipt = await ctx.db
    .query("accountErasures")
    .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
    .unique();
  if (!receipt) await ctx.db.insert("accountErasures", { ownerId, removedAt });
  if (!(await ctx.db.get("users", ownerId))) return;
  await ctx.db.patch("users", ownerId, { deleting: true });
  await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, {
    userId: ownerId,
  });
  const sessions = await ctx.runQuery(components.auth.public.listSessions, {
    userId: ownerId,
  });
  await ctx.runMutation(components.auth.public.revokeSessions, {
    sessionIds: sessions.map((s) => s.sessionId),
  });
  await ctx.scheduler.runAfter(0, internal.account.purge, { ownerId });
}

export function findBookmark(
  ctx: QueryCtx,
  ownerId: Id<"users">,
  entryId: string,
) {
  return ctx.db
    .query("bookmarks")
    .withIndex("by_ownerId_and_entryId", (q) =>
      q.eq("ownerId", ownerId).eq("entryId", entryId),
    )
    .unique();
}
