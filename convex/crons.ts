import { cronJobs } from "convex/server";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";

// The mail component otherwise retains finalized sign-in messages indefinitely.
export const expireMail = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const olderThan = 24 * 60 * 60 * 1_000;
    await ctx.scheduler.runAfter(0, components.resend.lib.cleanupOldEmails, {
      olderThan,
    });
    await ctx.scheduler.runAfter(
      0,
      components.resend.lib.cleanupAbandonedEmails,
      { olderThan },
    );
  },
});

const crons = cronJobs();
crons.daily(
  "Expire sign-in mail",
  { hourUTC: 2, minuteUTC: 0 },
  internal.crons.expireMail,
);
export default crons;
