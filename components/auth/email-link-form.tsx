"use client";

import { useSignInWithEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { authMessage } from "@/lib/auth/messages";

function LinkIssue({ message }: { message: string }) {
  return (
    <div className="account-intro">
      <p role="alert">{message}</p>
      <Link href="/sign-in">Request a fresh link</Link>
    </div>
  );
}

function Verify({ code }: { code: string }) {
  const state = useSignInWithEmailMagicLink(api.auth, { emailCode: code });
  useEffect(() => {
    if (state.status !== "complete") return;
    let signup = false;
    try {
      signup = localStorage.getItem("millio.signup") === "1";
      localStorage.removeItem("millio.signup");
    } catch {
      /* Login still works when preference storage is unavailable. */
    }
    window.location.replace(signup ? "/account/welcome" : "/journal#home");
  }, [state.status]);
  if (state.status === "error")
    return <LinkIssue message={authMessage(state.userError)} />;
  return (
    <p role="status">
      {state.status === "loading"
        ? "Checking your sign-in link…"
        : "Opening your journal…"}
    </p>
  );
}

export function EmailLinkForm() {
  const [code, setCode] = useState<string | null>(null);
  const captured = useRef(false);
  useEffect(() => {
    if (captured.current) return;
    captured.current = true;
    const url = new URL(window.location.href);
    setCode(
      url.searchParams.get("code") ??
        new URLSearchParams(url.hash.slice(1)).get("code") ??
        "",
    );
    // Keep the one-time code out of subsequent history entries and referrers.
    window.history.replaceState(window.history.state, "", url.pathname);
  }, []);
  if (code === null) return <p role="status">Checking your sign-in link…</p>;
  if (!code)
    return (
      <LinkIssue message="Open the complete link from your email to continue." />
    );
  return <Verify code={code} />;
}
