import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { currentOwner, requireOwner } from "./ownership";

export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("emailMagicLink"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => ctx.db.insert("users", {}),
});

export const me = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      id: v.id("users"),
      displayName: v.optional(v.string()),
      muted: v.optional(v.boolean()),
    }),
  ),
  handler: async (ctx) => {
    const owner = await currentOwner(ctx);
    if (!owner) return null;
    return {
      id: owner._id,
      displayName: owner.displayName,
      muted: owner.muted,
    };
  },
});

export const completeProfile = mutation({
  args: { expectedOwnerId: v.string(), displayName: v.string() },
  returns: v.null(),
  handler: async (ctx, { expectedOwnerId, displayName }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    const name = displayName.trim();
    if (!name || name.length > 100 || /[\p{Cc}]/u.test(name))
      throw new ConvexError("INVALID_NAME");
    const user = await ctx.db.get("users", ownerId);
    if (user?.displayName && user.displayName !== name)
      throw new ConvexError("PROFILE_COMPLETE");
    if (!user?.displayName)
      await ctx.db.patch("users", ownerId, { displayName: name });
  },
});

export const setMuted = mutation({
  args: { expectedOwnerId: v.string(), muted: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { expectedOwnerId, muted }) => {
    const ownerId = await requireOwner(ctx, expectedOwnerId);
    await ctx.db.patch("users", ownerId, { muted });
  },
});
