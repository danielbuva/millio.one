import auth from "@convex-dev/auth/convex.config.js";
import authEmail from "@convex-dev/auth/components/email/convex.config.js";
import resend from "@convex-dev/resend/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    SITE_URL: v.string(),
    SENDER_EMAIL: v.string(),
    RESEND_API_KEY: v.string(),
    MILLIO_TEST_MAILBOX: v.optional(v.string()),
  },
});
app.use(auth);
app.use(authEmail);
app.use(resend);
export default app;
