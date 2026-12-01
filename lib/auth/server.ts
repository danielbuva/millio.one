import { setupConvexAuthServer } from "@convex-dev/auth/ssr";
import { setupConvexAuthNextjs } from "@convex-dev/auth/ssr/nextjs";
import { api } from "@/convex/_generated/api";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

export const nextAuth = convexUrl
  ? setupConvexAuthNextjs({
      convexUrl,
      refreshSession: api.auth.refreshSession,
      isAuthenticated: api.auth.isAuthenticated,
    })
  : null;

const handlers = convexUrl
  ? setupConvexAuthServer({
      convexUrl,
      refreshSession: api.auth.refreshSession,
      signOut: api.auth.signOut,
      signIn: [api.auth.signInWithEmailMagicLink],
      cookieOptions: { secure: process.env.NODE_ENV === "production" },
    })
  : null;

export function authHandler(
  name: "refreshHandler" | "signOutHandler" | "convexProxyHandler",
) {
  return async (request: Request) => {
    const result = handlers
      ? await handlers[name](request)
      : Response.json(
          { error: "Private accounts are unavailable." },
          { status: 503 },
        );
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  };
}
