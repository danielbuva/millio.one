import { type NextRequest, NextResponse } from "next/server";
import { nextAuth } from "@/lib/auth/server";

function isPrivate(path: string) {
  return (
    path === "/journal" ||
    path.startsWith("/journal/") ||
    path === "/account" ||
    path.startsWith("/account/")
  );
}

const guard = nextAuth?.convexAuthNextjsProxy(async (request, auth) => {
  if (isPrivate(request.nextUrl.pathname) && !(await auth.isAuthenticated())) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  if (
    ["/", "/login", "/sign-in", "/sign-up"].includes(
      request.nextUrl.pathname,
    ) &&
    (await auth.isAuthenticated())
  ) {
    return NextResponse.redirect(new URL("/journal#logout", request.url));
  }
});

export async function proxy(request: NextRequest) {
  const response = guard
    ? await guard(request)
    : isPrivate(request.nextUrl.pathname)
      ? NextResponse.redirect(new URL("/sign-in", request.url))
      : NextResponse.next();
  if (request.nextUrl.pathname === "/" && !response.headers.has("Location"))
    return response;
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/journal/:path*",
    "/account/:path*",
    "/sign-in",
    "/sign-up",
    "/validate-email",
  ],
};
