"use client";

import { useMutation } from "convex/react";
import { useRef, useState } from "react";
import { useMillioPreferences } from "@/components/original/Layout";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AccountExitControls } from "./account-exit-controls";

export function PrivateMute({ id }: { id: Id<"users"> }) {
  const { muted, setMuted } = useMillioPreferences();
  const saveMute = useMutation(api.users.setMuted);
  const [issue, setIssue] = useState("");
  const [pending, setPending] = useState(false);
  const toggling = useRef(false);
  async function toggle() {
    if (toggling.current) return;
    toggling.current = true;
    setPending(true);
    setIssue("");
    setMuted(!muted);
    try {
      await saveMute({ expectedOwnerId: id, muted: !muted });
    } catch {
      setMuted(muted);
      setIssue("Sound preference couldn’t sync. Try again.");
    } finally {
      toggling.current = false;
      setPending(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="plain-link"
        disabled={pending}
        onClick={toggle}
      >
        {muted ? "unmute" : "mute"}
      </button>
      {issue && <p role="alert">{issue}</p>}
    </>
  );
}

export function PrivateLogout({ onHome }: { onHome: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const working = useRef(false);
  return (
    <AccountExitControls
      busy={busy}
      compact={{ onHome, error }}
      run={async (work, failure) => {
        if (working.current) return;
        working.current = true;
        setBusy(true);
        setError("");
        try {
          await work();
        } catch {
          setError(failure);
        } finally {
          working.current = false;
          setBusy(false);
        }
      }}
    />
  );
}
