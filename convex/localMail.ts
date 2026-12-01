import { v } from "convex/values";
import type { FunctionArgs } from "convex/server";
import { type components, internal } from "./_generated/api";
import { internalMutation, internalQuery } from "./_generated/server";
import { localTestMailboxEnabled } from "./mailConfig";

// Used only by operators against a loopback backend. No public mail-reading function.
export const capture = internalMutation({
  args: {
    options: v.object({
      apiKey: v.string(),
      testMode: v.boolean(),
      initialBackoffMs: v.number(),
      retryAttempts: v.number(),
    }),
    from: v.string(),
    to: v.array(v.string()),
    text: v.optional(v.string()),
    subject: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (
    ctx,
    args: FunctionArgs<typeof components.resend.lib.sendEmail>,
  ): Promise<string> => {
    const recipient = args.to[0];
    const url = args.text?.match(/https?:\/\/[^\s]+/)?.[0];
    if (
      !localTestMailboxEnabled() ||
      !recipient?.endsWith("@example.invalid") ||
      !url
    ) {
      throw new Error("Local test mailbox accepts synthetic recipients only");
    }
    const id = await ctx.db.insert("localTestMail", { recipient, url });
    await ctx.scheduler.runAfter(600_000, internal.localMail.expire, { id });
    return id;
  },
});

export const latest = internalQuery({
  args: { recipient: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { recipient }) => {
    if (!localTestMailboxEnabled() || !recipient.endsWith("@example.invalid"))
      return null;
    const row = await ctx.db
      .query("localTestMail")
      .withIndex("by_recipient", (q) => q.eq("recipient", recipient))
      .order("desc")
      .first();
    return row?.url ?? null;
  },
});

export const expire = internalMutation({
  args: { id: v.id("localTestMail") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    await ctx.db.delete("localTestMail", id);
  },
});
