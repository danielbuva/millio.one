import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";
import { currentOwner } from "./ownership";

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
  returns: v.union(v.null(), v.object({ id: v.id("users") })),
  handler: async (ctx) => {
    const id = await currentOwner(ctx);
    return id ? { id } : null;
  },
});
