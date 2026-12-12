"use client";

import { useState } from "react";
import { useJournal } from "@/hooks/journal/context";
import { letterLimit } from "@/lib/journal/letters";
import { calendarKey } from "./archive-data";
import { JournalNav } from "../JournalHome";
import { PageWrapper } from "../Layout";
import "./letters.css";

interface LetterDraft {
  body: string;
  date: string;
}

// Keep the pending operation in the book across page changes.
export interface LetterDesk {
  draft?: LetterDraft;
  busy?: boolean;
  message?: number | "deleted";
  error?: string;
}

export async function sealLetter(
  { draft, busy }: LetterDesk,
  update: (state: LetterDesk) => void,
  send: (body: string, opensAt: number) => Promise<void>,
) {
  if (busy || !draft?.body.trim()) return;
  const opensAt = new Date(`${draft.date}T00:00:00`).getTime();
  if (!Number.isFinite(opensAt) || opensAt <= Date.now()) {
    update({ draft, error: "choose a day after today." });
    return;
  }
  update({ draft, busy: true });
  try {
    await send(draft.body, opensAt);
    update({ message: opensAt });
  } catch {
    update({
      draft,
      error:
        "your letter couldn’t be sealed. check your connection or storage and try again.",
    });
  }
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
  desk,
  update,
  onBack,
}: {
  now: Date;
  desk: LetterDesk;
  update: (state: LetterDesk) => void;
  onBack: () => void;
}) {
  const journal = useJournal();
  const { draft, busy, message, error } = desk;
  const [deleting, setDeleting] = useState<string | null>(null);
  const offline = journal.mode === "private" && journal.status === "offline";
  const first = !journal.keepsakesLoading && journal.letters.length === 0;
  const [closed, setClosed] = useState(false);
  const letter = draft ?? { body: "", date: afterDays(now, 7) };

  async function remove(id: string) {
    if (busy) return;
    update({ draft, busy: true });
    try {
      await journal.removeLetter(id);
      setDeleting(null);
      update({ draft, message: "deleted" });
    } catch {
      update({ draft, error: "couldn’t delete that letter. try again." });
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
        {first || (draft && !closed) ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!offline) void sealLetter(desk, update, journal.sendLetter);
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
                setClosed(false);
                update({
                  draft: { ...letter, body: event.currentTarget.value },
                });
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
                  setClosed(false);
                  update({
                    draft: { ...letter, date: event.currentTarget.value },
                  });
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
                  onClick={() => setClosed(true)}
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
              update({ draft: letter });
              setClosed(false);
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
