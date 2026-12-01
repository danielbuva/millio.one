import { v } from "convex/values";
import { components } from "./_generated/api";
import { internalQuery } from "./_generated/server";

// A read-only operator check. The separate legacy ownership attestation stays offline.
export const checkOwner = internalQuery({
  args: { ownerId: v.id("users"), emailDigest: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { ownerId, emailDigest }): Promise<boolean> => {
    const user = await ctx.db.get("users", ownerId);
    if (!user || user.deleting) return false;
    const verifiedEmail = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId: ownerId },
    );
    if (!verifiedEmail) return false;
    const bytes = new TextEncoder().encode(verifiedEmail.trim().toLowerCase());
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    return hex === emailDigest;
  },
});
