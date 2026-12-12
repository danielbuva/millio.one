"use client";

import { useState } from "react";
import { useJournal } from "@/hooks/journal/context";
import { letterLimit } from "@/lib/journal/letters";
import { calendarKey } from "./archive-data";
import { JournalNav } from "../JournalHome";
import { PageWrapper } from "../Layout";
import "./letters.css";

export interface LetterDraft {
  body: string;
  date: string;
}

function afterDays(now: Date, days: number) {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  return calendarKey(date);
}

function dateLabel(ms: number) {
  return new Date(ms).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function Envelope({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="32"
      height="32"
      viewBox="0 0 32 32"
      stroke="currentColor"
      strokeWidth="1.3"
      fill="none"
      strokeLinejoin="round"
    >
      {open ? (
        <path d="M2 13 16 3l14 10v16H2zm0 0 14 9 14-9M2 29l10-9m8 0 10 9" />
      ) : (
        <path d="M2 7h28v19H2zm0 0 14 11L30 7M2 26l10-11m8 0 10 11" />
      )}
    </svg>
  );
}

export function Letters({
  now,
  draft,
  onDraft,
  onBack,
}: {
  now: Date;
  draft: LetterDraft | null;
  onDraft: (draft: LetterDraft | null) => void;
  onBack: () => void;
}) {
  const journal = useJournal();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<number | "deleted" | null>(null);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const offline = journal.mode === "private" && journal.status === "offline";
  const first = !journal.keepsakesLoading && journal.letters.length === 0;
  const [writing, setWriting] = useState(Boolean(draft));
  const letter = draft ?? { body: "", date: afterDays(now, 7) };

  async function seal() {
    if (busy || !letter.body.trim()) return;
    setError("");
    const opensAt = new Date(`${letter.date}T00:00:00`).getTime();
    if (!Number.isFinite(opensAt) || opensAt <= Date.now()) {
      setError("choose a day after today.");
      return;
    }
    setBusy(true);
    try {
      await journal.sendLetter(letter.body, opensAt);
      onDraft(null);
      setWriting(false);
      setMessage(opensAt);
    } catch {
      setError(
        "your letter couldn’t be sealed. check your connection or storage and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage(null);
    try {
      await journal.removeLetter(id);
      setDeleting(null);
      setMessage("deleted");
    } catch {
      setError("couldn’t delete that letter. try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageWrapper
      hideLeft
      hideRight
      onPageDown={onBack}
      downLabel="return to journey"
      scrollLayout={{
        label: "letters to yourself",
        header: (
          <>
            <h1>letters.</h1>
            <p className="home-date">to your future self</p>
            <div className="divider" />
          </>
        ),
        footer: <JournalNav />,
      }}
    >
      <div className="letter-desk">
        {message === "deleted" && <p role="status">letter deleted.</p>}
        {typeof message === "number" && message > now.getTime() && (
          <p role="status">letter sealed until {dateLabel(message)}.</p>
        )}
        {offline && <p>connect to open or seal letters.</p>}
        {error && <p role="alert">{error}</p>}
        {journal.keepsakesLoading && !offline && (
          <p role="status">opening letters…</p>
        )}
        {first || writing ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void seal();
            }}
          >
            <label htmlFor="letter-body">
              dear future me,
              <span className="millio-sr-only">letter to your future self</span>
            </label>
            <textarea
              id="letter-body"
              placeholder="what would you like to remember?"
              maxLength={letterLimit}
              value={letter.body}
              required
              disabled={busy}
              onChange={(event) => {
                setWriting(true);
                onDraft({ ...letter, body: event.currentTarget.value });
              }}
            />
            <label className="letter-date">
              open on
              <input
                type="date"
                min={afterDays(now, 1)}
                max="9999-12-31"
                value={letter.date}
                required
                disabled={busy}
                onChange={(event) => {
                  setWriting(true);
                  onDraft({ ...letter, date: event.currentTarget.value });
                }}
              />
            </label>
            <p className="letter-note">
              {journal.mode === "demo"
                ? "demo letters stay in this tab until you close it."
                : "come back here to read it on the day you choose."}
            </p>
            <div className="letter-actions">
              {!first && (
                <button
                  type="button"
                  className="original-plain-button"
                  disabled={busy}
                  onClick={() => setWriting(false)}
                >
                  close
                </button>
              )}
              <button
                className="letter-action"
                type="submit"
                disabled={!letter.body.trim() || busy || offline}
              >
                seal letter
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="letter-action"
            disabled={busy}
            onClick={() => {
              setMessage(null);
              setError("");
              setWriting(true);
            }}
          >
            {draft?.body ? "continue writing" : "write a letter"}
          </button>
        )}
        {journal.letters.map((item) => (
          <article className="letter" key={item.id}>
            {item.body === undefined ? (
              <div className="letter-heading">
                <Envelope open={false} />
                <span>opens {dateLabel(item.opensAt)}</span>
              </div>
            ) : (
              <details>
                <summary className="letter-heading">
                  <Envelope open />
                  <span>read letter from {dateLabel(item.createdAt)}</span>
                </summary>
                <p className="letter-body">{item.body}</p>
              </details>
            )}
            <div className="letter-actions">
              {deleting === item.id ? (
                <>
                  <button
                    type="button"
                    className="original-plain-button"
                    disabled={busy}
                    onClick={() => setDeleting(null)}
                  >
                    keep
                  </button>
                  <button
                    type="button"
                    className="original-plain-button"
                    disabled={busy || offline}
                    onClick={() => remove(item.id)}
                  >
                    delete forever
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="original-plain-button"
                  disabled={busy || offline}
                  onClick={() => setDeleting(item.id)}
                >
                  delete letter
                </button>
              )}
            </div>
          </article>
        ))}
        {journal.moreLetters && (
          <button
            type="button"
            className="more-pages"
            onClick={journal.loadMoreLetters}
          >
            older letters
          </button>
        )}
      </div>
    </PageWrapper>
  );
}
