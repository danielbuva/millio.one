"use client";

import { useConvexAuth, useQuery } from "convex/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { PrivateJournalProvider } from "@/hooks/journal/provider";
import "@/styles/auth.css";

export function PrivateSession({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const owner = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  if (isLoading || (isAuthenticated && owner === undefined)) {
    return (
      <p className="session-wait" role="status">
        Opening your journal…
      </p>
    );
  }
  if (!isAuthenticated || !owner) {
    return (
      <section className="account-main">
        <h1>Sign in again.</h1>
        <p>
          Your session has ended. Sign in with the same account to recover
          drafts stored on this device.
        </p>
        <Link className="account-primary" href="/sign-in">
          Sign in
        </Link>
      </section>
    );
  }
  return (
    <PrivateJournalProvider key={owner.id} ownerId={owner.id}>
      {children}
    </PrivateJournalProvider>
  );
}
