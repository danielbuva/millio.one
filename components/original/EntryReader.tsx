"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { JournalEntry } from "@/convex/model";
import type { Journal } from "@/hooks/journal/context";
import YesNo from "./icons/YesNo";
import { NavBar, PageWrapper } from "./Layout";
import {
  breathCount,
  dateText,
  durationText,
  editHash,
  entryHash,
  ritualName,
  timeText,
} from "./journey-data";
import "@/styles/original/entry-details.css";

function Value({ label, children }: { label: string; children: ReactNode }) {
  if (children === undefined || children === null || children === "")
    return null;
  return (
    <p>
      {label}
      <br />
      <span>{children}</span>
    </p>
  );
}

function rating(value?: number) {
  return value === undefined ? undefined : `${value + 1}/5`;
}

function EntryBody({ entry }: { entry: JournalEntry }) {
  const detail = entry.reflection;
  const origins = detail?.origin.join(", ");
  const feelings = detail?.description.join(", ");
  const pace =
    entry.breathsPerMinute ??
    (entry.paceSeconds ? 60 / (4 * entry.paceSeconds) : 4);
  return (
    <div className="entry-detail-body">
      {entry.kind === "daily" && (
        <>
          <Value label="how well you slept">{rating(detail?.sleep)}</Value>
          <Value label="how motivated you felt">
            {rating(detail?.motivation)}
          </Value>
          <Value label="what you wanted to focus on">{origins}</Value>
        </>
      )}
      {entry.kind === "nightly" && (
        <>
          <Value label="how well rested you felt">{rating(detail?.rest)}</Value>
          <Value label="how stressful you felt">{rating(detail?.stress)}</Value>
          <Value label="how productive you felt">
            {rating(detail?.productive)}
          </Value>
          <Value label="how you would describe your feelings">{feelings}</Value>
          <Value label="what influenced your feelings">{origins}</Value>
        </>
      )}
      {entry.kind === "mood" && (
        <>
          <Value label="you were feeling">
            {rating(entry.mood === undefined ? undefined : entry.mood - 1)}
          </Value>
          <Value label="how you would describe your feelings">{feelings}</Value>
          <Value
            label={
              detail?.origin.length === 1
                ? "this influenced your feelings"
                : "these influenced your feelings"
            }
          >
            {origins}
          </Value>
        </>
      )}
      {entry.kind === "breathing" && (
        <>
          <Value label="pace">
            {pace < 4 ? "slower" : pace === 4 ? "neutral" : "faster"}
          </Value>
          <Value label="duration">
            {durationText(entry.durationSeconds ?? 0)}
          </Value>
          <Value label="number of breaths">{breathCount(entry)}</Value>
        </>
      )}
      {entry.kind === "meditation" && (
        <Value label="you sat for">
          {durationText(entry.durationSeconds ?? 0)}
        </Value>
      )}
      {!detail && entry.title && (
        <Value label={entry.title}>{entry.body}</Value>
      )}
      {entry.answers.map((answer) => (
        <Value
          key={`${answer.prompt}\u0000${answer.response}`}
          label={answer.prompt}
        >
          {answer.response}
        </Value>
      ))}
      {(detail || !entry.title) && entry.body && <p>{entry.body}</p>}
      {detail?.prepared !== undefined && (
        <p className="pb">
          you {detail.prepared ? "felt" : "didn’t feel"} prepared for{" "}
          {entry.kind === "nightly" ? "the night" : "the day"}.
        </p>
      )}
    </div>
  );
}

export function EntryReader({
  entry,
  returnPage,
  journal,
  now,
  go,
  onBreatheAgain,
  onSitAgain,
}: {
  onSitAgain: () => void;
  entry: JournalEntry;
  returnPage: string;
  journal: Journal;
  now: Date;
  go: (page: string) => void;
  onBreatheAgain: (pace?: number) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [bookmarkError, setBookmarkError] = useState("");
  const bookmarked = journal.bookmarks.includes(entry.entryId);
  const bookmarkPending =
    journal.mode === "private" &&
    (journal.focused.id !== entry.entryId || journal.keepsakesLoading);
  const [error, setError] = useState("");
  const deleteButton = useRef<HTMLButtonElement>(null);
  const confirmDialog = useRef<HTMLElement>(null);
  useEffect(() => {
    if (confirm) confirmDialog.current?.focus();
  }, [confirm]);
  const { relative, date } = dateText(entry.occurredAt, entry.timeZone, now);
  const title =
    entry.kind === "mood"
      ? (entry.reflection?.description[0] ?? "mood")
      : entry.kind === "note"
        ? "journal"
        : entry.kind === "meditation"
          ? "meditation"
          : ritualName(entry);
  const index = journal.entries.findIndex(
    (item) => item.entryId === entry.entryId,
  );
  const [previous, next] =
    index >= 0 && journal.entries.length > 1
      ? [
          (index + journal.entries.length - 1) % journal.entries.length,
          (index + 1) % journal.entries.length,
        ].map((i) => journal.entries[i])
      : [];

  function dismiss() {
    if (deleting) return;
    setConfirm(false);
    requestAnimationFrame(() => deleteButton.current?.focus());
  }

  async function remove() {
    if (deleting) return;
    setDeleting(true);
    try {
      await journal.remove(entry);
      go(returnPage);
    } catch {
      setDeleting(false);
      setError("your entry couldn’t be deleted. try again.");
    }
  }

  async function toggleBookmark() {
    if (savingBookmark || bookmarkPending) return;
    setSavingBookmark(true);
    setBookmarkError("");
    try {
      await journal.setBookmark(entry.entryId, !bookmarked);
    } catch {
      setBookmarkError(
        "couldn’t update your bookmarks. reconnect or check your storage and try again.",
      );
    } finally {
      setSavingBookmark(false);
    }
  }

  return (
    <PageWrapper
      onPageLeft={() => {
        if (confirm) dismiss();
        else go(previous ? entryHash(previous.entryId) : returnPage);
      }}
      onPageRight={next ? () => go(entryHash(next.entryId)) : undefined}
      disabledRight={confirm}
      disabledLeft={deleting}
      scrollLayout={{
        label: "entry contents",
        header: (
          <div className="entry-detail-heading">
            <p className="entry-created-at">
              {relative === "today" || relative === "yesterday"
                ? relative
                : date}{" "}
              at {timeText(entry)}
            </p>
            <div className="entry-title">
              <h1>{title}.</h1>
              <button
                type="button"
                className="entry-bookmark"
                onClick={toggleBookmark}
                disabled={savingBookmark || bookmarkPending}
                aria-busy={savingBookmark || bookmarkPending}
                aria-pressed={bookmarkPending ? undefined : bookmarked}
                aria-label="bookmark entry"
                title={bookmarked ? "remove bookmark" : "bookmark entry"}
              >
                <svg
                  aria-hidden="true"
                  visibility={bookmarkPending ? "hidden" : undefined}
                  width="18"
                  height="24"
                  viewBox="0 0 18 24"
                  stroke="currentColor"
                  fill={bookmarked ? "currentColor" : "none"}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                >
                  <path d="M2 2h14v20l-7-5-7 5z" />
                </svg>
              </button>
            </div>
            {bookmarkError && <p role="alert">{bookmarkError}</p>}
          </div>
        ),
        overlay: confirm ? (
          <section
            id="confirm-delete"
            ref={confirmDialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-entry-title"
            tabIndex={-1}
          >
            <div id="confirm-delete-content">
              <h1 id="confirm-entry-title">confirm delete.</h1>
              <YesNo
                yes={deleting ? "deleting…" : "delete"}
                no="go back"
                onNo={dismiss}
                onYes={() => {
                  remove();
                }}
              />
              {error && <p role="alert">{error}</p>}
            </div>
          </section>
        ) : null,
        footer: (
          <NavBar
            left={
              entry.kind === "breathing" ? (
                <button
                  type="button"
                  className="nav-link original-plain-button"
                  data-preload="breathe"
                  onClick={() => onBreatheAgain(entry.breathsPerMinute)}
                >
                  breathe again
                </button>
              ) : entry.kind === "meditation" ? (
                <button
                  type="button"
                  className="nav-link original-plain-button"
                  onClick={onSitAgain}
                >
                  sit again
                </button>
              ) : (
                <a className="nav-link" href={`#${editHash(entry.entryId)}`}>
                  edit
                </a>
              )
            }
            middle={
              <a className="nav-link" href={`#${returnPage}`}>
                go back
              </a>
            }
            right={
              <button
                ref={deleteButton}
                className="delete-button"
                type="button"
                onClick={() => {
                  setConfirm(true);
                  setError("");
                }}
              >
                delete
              </button>
            }
          />
        ),
      }}
    >
      <EntryBody entry={entry} />
    </PageWrapper>
  );
}
