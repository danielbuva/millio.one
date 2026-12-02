"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useOwnerProfile } from "@/components/auth/private-session";
import { PageWrapper } from "@/components/original/Layout";
import { api } from "@/convex/_generated/api";
import "@/styles/original/public.css";

const options = [
  "mood",
  "focus",
  "productivity",
  "sleep",
  "stress",
  "anxiety",
  "something else",
];
export function Welcome() {
  const owner = useOwnerProfile();
  const router = useRouter();
  const complete = useMutation(api.users.completeProfile);
  const [name, setName] = useState("");
  const [focus, setFocus] = useState<string[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issue, setIssue] = useState("");
  useEffect(() => {
    if (owner?.displayName) router.replace("/journal#home");
  }, [owner?.displayName, router]);
  async function next() {
    if (!owner || !name.trim() || saving) return;
    if (!choosing) {
      setChoosing(true);
      return;
    }
    if (!focus.length) return;
    setSaving(true);
    setIssue("");
    try {
      // Like the 2023 ritual, the focus choices belong only to this moment.
      await complete({ expectedOwnerId: owner.id, displayName: name.trim() });
      router.replace("/journal#home");
    } catch {
      setSaving(false);
      setIssue("Your name couldn’t be saved. Reconnect and try again.");
    }
  }
  return (
    <PageWrapper
      hideLeft={!choosing}
      disabledLeft={saving}
      onPageLeft={() => setChoosing(false)}
      disabledRight={!name.trim() || (choosing && !focus.length) || saving}
      onPageRight={next}
      leftLabel="Back to your name"
      rightLabel={choosing ? "Open journal" : "Choose focus"}
    >
      <div className="opening-pages">
        <div className="opening-page">
          {choosing ? (
            <>
              <h1 className="signup-header">
                anything you’d like to focus on?
              </h1>
              <div id="focus-list">
                {options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="plain-link"
                    aria-pressed={focus.includes(option)}
                    onClick={() =>
                      setFocus((current) =>
                        current.includes(option)
                          ? current.filter((item) => item !== option)
                          : [...current, option],
                      )
                    }
                  >
                    {option}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h1 className="signup-header">what’s your name?</h1>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  next();
                }}
              >
                <input
                  className="auth-input"
                  placeholder="..."
                  aria-label="Your name"
                  autoComplete="given-name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.currentTarget.value)}
                />
              </form>
            </>
          )}
          {issue && <p role="alert">{issue}</p>}
        </div>
      </div>
    </PageWrapper>
  );
}
