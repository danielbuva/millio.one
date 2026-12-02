import { v } from "convex/values";
import { components } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, type QueryCtx } from "./_generated/server";

const binding = { ownerId: v.id("users"), emailDigest: v.string() };

async function verifiedOwner(
  ctx: QueryCtx,
  ownerId: Id<"users">,
  emailDigest: string,
): Promise<Doc<"users"> | null> {
  const user = await ctx.db.get("users", ownerId);
  if (!user || user.deleting) return null;
  const address = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, {
    userId: ownerId,
  });
  if (!address) return null;
  const normalized = address.trim().toLowerCase();
  if (normalized === "demo@user.io") return null;
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex === emailDigest ? user : null;
}

// Legacy account-control evidence remains with the operator, outside the application.
export const checkOwner = internalQuery({
  args: binding,
  returns: v.boolean(),
  handler: async (ctx, { ownerId, emailDigest }): Promise<boolean> =>
    (await verifiedOwner(ctx, ownerId, emailDigest)) !== null,
});

export const applyProfile = internalMutation({
  args: { ...binding, displayName: v.string(), muted: v.boolean() },
  returns: v.union(v.literal("applied"), v.literal("matched"), v.literal("unverified"),
    v.literal("unsupported"), v.literal("conflict")),
  handler: async (ctx, { ownerId, emailDigest, displayName, muted }) => {
    const owner = await verifiedOwner(ctx, ownerId, emailDigest);
    if (!owner) return "unverified" as const;
    if (!displayName || displayName !== displayName.trim() ||
        displayName.length > 100 || /[\p{Cc}]/u.test(displayName)) return "unsupported" as const;
    if ((owner.displayName !== undefined && owner.displayName !== displayName) ||
        (owner.muted !== undefined && owner.muted !== muted)) return "conflict" as const;

    if (owner.displayName !== undefined && owner.muted !== undefined) return "matched" as const;
    await ctx.db.patch("users", ownerId, {
      ...(owner.displayName === undefined ? { displayName } : {}),
      ...(owner.muted === undefined ? { muted } : {}),
    });
    return "applied" as const;
  },
});
