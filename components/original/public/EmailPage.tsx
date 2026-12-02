"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PageWrapper } from "@/components/original/Layout";
import { PublicNav } from "./PublicNav";
import "@/styles/original/public.css";

interface Props {
  signup: boolean;
  send?: (email: string) => Promise<string | undefined>;
  pending?: boolean;
}

export function EmailPage({ signup, send, pending = false }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const sending = useRef(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!send || sending.current || pending || !form.current?.reportValidity())
      return;
    sending.current = true;
    setError("");
    try {
      const issue = await send(email.trim());
      if (issue) setError(issue);
      else {
        // The email link can open in another tab. Only the requested flow crosses tabs.
        try {
          if (signup) localStorage.setItem("millio.signup", "1");
          else localStorage.removeItem("millio.signup");
        } catch {}
        setSent(true);
      }
    } catch {
      setError("The link couldn’t be sent. Reconnect and try again.");
    } finally {
      sending.current = false;
    }
  }
  return (
    <PageWrapper
      onPageLeft={() => {
        if (sent) setSent(false);
        else router.push(signup ? "/#intro" : "/");
      }}
      hideRight={sent || !send}
      disabledRight={!email.trim() || pending}
      onPageRight={submit}
      leftLabel="Back"
      rightLabel="Send sign-in link"
    >
      <div className="opening-pages">
        <div className="opening-page">
          {sent ? (
            <div role="status">
              <h1 className="signup-header">Check your inbox</h1>
              <p>
                Open the link sent to <strong>{email}</strong> in this browser
                within ten minutes.
              </p>
              <button
                className="plain-link"
                type="button"
                onClick={() => setSent(false)}
              >
                Use another email or request a fresh link
              </button>
            </div>
          ) : (
            <>
              <h1 className="signup-header">{signup ? "signup" : "login"}</h1>
              <form
                ref={form}
                onSubmit={(event) => {
                  event.preventDefault();
                  submit();
                }}
              >
                <input
                  className="auth-input"
                  aria-label="Email address"
                  name="email"
                  placeholder="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.currentTarget.value);
                    setError("");
                  }}
                  required
                  autoComplete="email"
                  spellCheck={false}
                  autoCapitalize="none"
                  disabled={!send}
                />
              </form>
              {send ? (
                <>
                  <p className="auth-hint">
                    {pending ? "sending…" : "we’ll send a sign-in link."}
                  </p>
                  <details className="auth-recovery">
                    <summary>need help?</summary>
                    <p>
                      Request a fresh link with the same email to recover your
                      journal. Open it in the browser where you asked for it.
                    </p>
                  </details>
                </>
              ) : (
                <p className="auth-hint">
                  Private accounts aren’t connected on this installation. Open
                  the demo to try Millio.
                </p>
              )}
              {error && <p role="alert">{error}</p>}
            </>
          )}
        </div>
      </div>
      <PublicNav signup={signup} />
    </PageWrapper>
  );
}
