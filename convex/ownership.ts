import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { QueryCtx } from "./_generated/server";

export async function currentOwner(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  const user = await ctx.db.get("users", userId);
  return user && !user.deleting ? user : null;
}

export async function requireOwner(ctx: QueryCtx, expectedOwnerId?: string) {
  const ownerId = (await currentOwner(ctx))?._id;
  if (!ownerId) throw new ConvexError("AUTH_REQUIRED");
  if (expectedOwnerId !== undefined && ownerId !== expectedOwnerId)
    throw new ConvexError("OWNER_CHANGED");
  return ownerId;
}
