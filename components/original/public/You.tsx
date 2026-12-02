"use client";

import { useMutation } from "convex/react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { AccountExitControls } from "@/components/auth/account-exit-controls";
import { useOwnerProfile } from "@/components/auth/private-session";
import {
  PageWrapper,
  useMillioPreferences,
} from "@/components/original/Layout";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LogoutChoices } from "./LogoutChoices";
import "@/styles/original/public.css";

type Go = () => void;
function PrivateMute({ id }: { id: Id<"users"> }) {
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

export function You({
  demo,
  onBack,
  onLogout,
}: {
  demo: boolean;
  onBack: Go;
  onLogout: Go;
}) {
  const owner = useOwnerProfile();
  const { muted, setMuted } = useMillioPreferences();
  const base = demo ? "/demo" : "/journal";
  return (
    <PageWrapper onPageLeft={onBack} onPageRight={onBack}>
      <h1>you.</h1>
      <p>hi</p>
      <div className="divider" />
      <div className="profile-links">
        <button type="button" className="plain-link" onClick={onLogout}>
          logout
        </button>
        {owner ? (
          <PrivateMute id={owner.id} />
        ) : (
          <button
            type="button"
            className="plain-link"
            onClick={() => setMuted(!muted)}
          >
            {muted ? "unmute" : "mute"}
          </button>
        )}
        <Link
          href={`/about?from=${demo ? "demo" : "journal"}`}
          className="auth-link"
        >
          about
        </Link>
      </div>
      <div className="profile-secondary">
        <a className="auth-link" href={`${base}#preferences`}>
          preferences
        </a>
      </div>
    </PageWrapper>
  );
}

function PrivateLogout({ onHome }: { onHome: Go }) {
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
export function ConfirmLogout({
  onHome,
  onLogout,
  name,
}: {
  onHome: Go;
  onLogout: Go;
  name?: string;
}) {
  const owner = useOwnerProfile();
  return owner ? (
    <PrivateLogout onHome={onHome} />
  ) : (
    <LogoutChoices name={name} onHome={onHome} onLogout={onLogout} />
  );
}

function Choice({
  selected,
  children,
  choose,
}: {
  selected: boolean;
  children: ReactNode;
  choose: Go;
}) {
  return (
    <button
      type="button"
      className="plain-link"
      aria-pressed={selected}
      onClick={choose}
    >
      {children}
    </button>
  );
}
export function Preferences({ demo, onBack }: { demo: boolean; onBack: Go }) {
  const { theme, setTheme, accent, setAccent } = useMillioPreferences();
  return (
    <PageWrapper onPageLeft={onBack} onPageRight={onBack}>
      <h1>preferences.</h1>
      <p>appearance</p>
      <div className="divider" />
      <div className="preference-choices">
        <fieldset>
          <legend>background</legend>
          {(["black", "dim", "light"] as const).map((value) => (
            <Choice
              key={value}
              selected={theme === value}
              choose={() => setTheme(value)}
            >
              {value}
            </Choice>
          ))}
        </fieldset>
        <fieldset>
          <legend>color</legend>
          {["red", "orange", "yellow", "green", "blue", "purple", "pink"].map(
            (value, index) => (
              <Choice
                key={value}
                selected={accent === index}
                choose={() => setAccent(index)}
              >
                {value}
              </Choice>
            ),
          )}
        </fieldset>
        {demo ? (
          <>
            <p>This demo uses synthetic entries in this browser.</p>
            <Link className="auth-link" href="/privacy?from=demo">
              privacy
            </Link>
          </>
        ) : (
          <Link className="auth-link" href="/account">
            account &amp; privacy
          </Link>
        )}
      </div>
    </PageWrapper>
  );
}
