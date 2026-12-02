import { setupEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { components, internal } from "./_generated/api";
import { env } from "./_generated/server";
import { localTestMailboxEnabled } from "./mailConfig";

const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

type LinkFunctions = ReturnType<
  ReturnType<typeof setupEmailMagicLink<"users">>["attachUserCallbacks"]
>;
const linkMethods: LinkFunctions = setupEmailMagicLink(auth, {
  component: components.authEmail,
  emailSender: {
    kind: "resend",
    sendEmail: localTestMailboxEnabled()
      ? internal.localMail.capture
      : components.resend.lib.sendEmail,
    apiKey: env.RESEND_API_KEY,
    from: `Millio One <${env.SENDER_EMAIL}>`,
  },
  url: `${env.SITE_URL}/validate-email`,
}).attachUserCallbacks({ createUser: internal.users.createUser });

export const sendEmailMagicLink: LinkFunctions["sendEmailMagicLink"] =
  linkMethods.sendEmailMagicLink;
export const signInWithEmailMagicLink: LinkFunctions["signInWithEmailMagicLink"] =
  linkMethods.signInWithEmailMagicLink;
