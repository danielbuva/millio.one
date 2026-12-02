"use client";

import { useConvexAuth, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
} from "react";
import { useMillioPreferences } from "@/components/original/Layout";
import { api } from "@/convex/_generated/api";
import { PrivateJournalProvider } from "@/hooks/journal/provider";
import "@/styles/auth.css";

type Profile = NonNullable<FunctionReturnType<typeof api.users.me>>;
const ProfileContext = createContext<Profile | null>(null);
export function useOwnerProfile() {
  return useContext(ProfileContext);
}

function SoundPreference({ owner }: { owner: Profile }) {
  const { setMuted } = useMillioPreferences();
  const lastApplied = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    if (owner.muted !== undefined && owner.muted !== lastApplied.current) {
      lastApplied.current = owner.muted;
      setMuted(owner.muted);
    }
  }, [owner.muted, setMuted]);
  return null;
}

export function PrivateSession({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const owner = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  if (isLoading || (isAuthenticated && owner === undefined))
    return (
      <p className="session-wait" role="status">
        Opening your journal…
      </p>
    );
  if (!isAuthenticated || !owner)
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
  return (
    <ProfileContext.Provider value={owner}>
      <PrivateJournalProvider key={owner.id} ownerId={owner.id}>
        <SoundPreference owner={owner} />
        {children}
      </PrivateJournalProvider>
    </ProfileContext.Provider>
  );
}
