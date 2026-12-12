"use client";

import Link from "next/link";
import { type ReactNode, useContext } from "react";
import { ProfileContext } from "@/components/auth/owner-profile";
import {
  PageWrapper,
  useMillioPreferences,
} from "@/components/original/Layout";
import { LogoutChoices } from "./LogoutChoices";
import "@/styles/original/public.css";

type Go = () => void;
export function You({
  demo,
  onBack,
  onLogout,
}: {
  demo: boolean;
  onBack: Go;
  onLogout: Go;
}) {
  const profile = useContext(ProfileContext);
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
        {profile?.mute ?? (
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
        <a className="auth-link" href={`${base}#preferences`}>
          preferences
        </a>
      </div>
    </PageWrapper>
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
  const profile = useContext(ProfileContext);
  return profile ? (
    <profile.Logout onHome={onHome} />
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
