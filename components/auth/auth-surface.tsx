import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { nextAuth } from "@/lib/auth/server";

export function AuthSurface({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  if (!nextAuth) {
    return (
      <div className="account-intro">
        <p>
          Private accounts aren’t connected on this installation. The demo is
          open to explore with a sample journal.
        </p>
        <Link className="account-primary" href="/demo">
          Open the demo <span aria-hidden="true">↗</span>
        </Link>
      </div>
    );
  }
  const Provider = nextAuth.ConvexAuthNextjsServerProvider;
  return (
    <Suspense fallback={fallback ?? <p role="status">Opening your journal…</p>}>
      <Provider>{children}</Provider>
    </Suspense>
  );
}
