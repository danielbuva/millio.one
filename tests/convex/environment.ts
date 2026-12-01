import { registerCore, sessionIdentity } from "@convex-dev/auth/test";
import {
  registerEmail,
  registerResendStub,
  sentEmails,
} from "@convex-dev/auth/components/email/test";
import { convexTest } from "convex-test";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.ts");

export function setup() {
  const t = convexTest(schema, modules);
  registerCore(t);
  registerEmail(t);
  registerResendStub(t);
  return t;
}

export async function requestLink(t: ReturnType<typeof setup>, email: string) {
  const response = await t
    .withRequestMetadata({ ip: "192.0.2.44" })
    .mutation(api.auth.sendEmailMagicLink, { email });
  if (!response.success) throw new Error("Synthetic mail request failed");
  const message = (await sentEmails(t)).findLast((m) => m.to.includes(email));
  const link = message?.text?.match(/https?:\/\/[^\s]+/)?.[0];
  const emailCode = link && new URL(link).searchParams.get("code");
  if (!emailCode) throw new Error("Missing synthetic mail");
  return { browserSecret: response.browserSecret, emailCode };
}

export async function signIn(t: ReturnType<typeof setup>, email: string) {
  const args = await requestLink(t, email);
  const result = await t
    .withRequestMetadata({ ip: "192.0.2.44" })
    .mutation(api.auth.signInWithEmailMagicLink, args);
  if (result.status !== "complete") throw new Error("Synthetic sign-in failed");
  return {
    client: t.withIdentity(sessionIdentity(result.tokens)),
    tokens: result.tokens,
    args,
  };
}
