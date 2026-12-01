"use client";

import { useSendEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/react";
import { type FormEvent, useState } from "react";
import { api } from "@/convex/_generated/api";
import { authMessage } from "@/lib/auth/messages";

export function SignInForm() {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const email = String(
      new FormData(event.currentTarget).get("email") ?? "",
    ).trim();
    const result = await sendMagicLink({ email });
    if (result.success) setSentTo(email);
    else setError(authMessage(result.userError));
  }

  if (sentTo) {
    return (
      <div className="account-intro">
        <div role="status">
          <h2>Check your inbox</h2>
          <p>
            We sent a sign-in link to <strong>{sentTo}</strong>. Open it in this
            browser within ten minutes.
          </p>
        </div>
        <button
          type="button"
          className="account-text-button"
          onClick={() => setSentTo("")}
        >
          Use another email or request a fresh link
        </button>
      </div>
    );
  }
  return (
    <>
      <p className="account-intro">
        Enter your email to open your journal. We’ll send a private sign-in
        link.
      </p>
      <form onSubmit={submit} className="account-form">
        <label>
          Email address
          <input
            required
            type="email"
            name="email"
            autoComplete="email"
            spellCheck={false}
            autoCapitalize="none"
          />
        </label>
        {error && (
          <p className="account-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="account-primary" disabled={pending}>
          {pending ? "Sending…" : "Send sign-in link"}{" "}
          <span aria-hidden="true">→</span>
        </button>
      </form>
      <details className="account-help">
        <summary>New here or returning?</summary>
        <p>
          Your first verified link creates a journal. To recover access later,
          request a fresh link with the same email. Keep access to that inbox
          and open each link on the device where you requested it.
        </p>
      </details>
    </>
  );
}
