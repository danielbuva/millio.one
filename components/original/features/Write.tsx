"use client";

import { useEffect, useRef, useState } from "react";
import type { DraftWriter } from "@/components/journal/draft-writer";
import { useDraft } from "@/components/journal/use-draft";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { entryHash } from "../journey-data";
import { NavBar, PageWrapper } from "../Layout";
import { JournalNav } from "../JournalHome";
import { AmbientSound } from "./AmbientSound";
import "./features.css";

const limit = 20_000;

export function blankPage(): JournalEntry {
  const now = Date.now();
  return {
    entryId: crypto.randomUUID(),
    version: 0,
    updatedAt: now,
    occurredAt: now,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    kind: "note",
    title: "",
    body: "",
    answers: [],
  };
}

interface Props {
  /** An existing page to edit. Without it, an unfinished page or a blank one opens. */
  entry?: JournalEntry;
  registerWriter: (writer: DraftWriter) => () => void;
  onDown?: () => void;
  /** Editing only: return to the entry. */
  onExit?: () => void;
  onSaved?: (entry: JournalEntry) => void;
}

export function Write({
  entry: restored,
  registerWriter,
  onDown,
  onExit,
  onSaved,
}: Props) {
  const journal = useJournal();
  const editing = Boolean(onExit);
  const [entry, setEntry] = useState(() => {
    if (restored) return restored;
    return (
      journal.drafts.find((e) => e.kind === "note" && e.version === 0) ??
      blankPage()
    );
  });
  const { original, writer, status } = useDraft(entry, journal);
  useEffect(() => registerWriter(writer), [registerWriter, writer]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [kept, setKept] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const quietTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => {
    if (!writing) return;
    function reveal() {
      setWriting(false);
    }
    window.addEventListener("pointermove", reveal);
    window.addEventListener("pointerdown", reveal);
    window.addEventListener("blur", reveal);
    return () => {
      clearTimeout(quietTimer.current);
      window.removeEventListener("pointermove", reveal);
      window.removeEventListener("pointerdown", reveal);
      window.removeEventListener("blur", reveal);
    };
  }, [writing]);
  const busyRef = useRef(false);
  const length = entry.body.length;
  const empty = !entry.body.trim();
  const conflict = journal.conflicts.some(
    (item) => item.mine.entryId === entry.entryId,
  );

  function write(body: string) {
    if (busyRef.current) return;
    clearTimeout(quietTimer.current);
    setWriting(Boolean(body));
    if (body) quietTimer.current = setTimeout(() => setWriting(false), 3500);
    const next = { ...entry, body };
    setEntry(next);
    setError("");
    setKept(null);
    if (!body.trim() && next.version === 0) {
      // An emptied new page is not worth keeping as a draft. Let any write in
      // flight land first, then drop it so it never lingers as unfinished.
      writer.complete();
      writer
        .flush()
        .then(() => journal.discardDraft(next.entryId))
        .catch(() => {});
      return;
    }
    writer.change(next);
  }

  async function keep() {
    if (busyRef.current || empty || length > limit || conflict) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await writer.flush();
      await journal.save(entry, original.current);
      writer.complete();
      if (editing) {
        onSaved?.(entry);
        return;
      }
      // Start a fresh page, like turning to the next blank sheet.
      const fresh = blankPage();
      original.current = fresh;
      setEntry(fresh);
      setKept(entry.entryId);
    } catch {
      setError(
        "your page is still open. check your connection or storage and try again.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function leave(action?: () => void) {
    if (!action) return;
    if (await writer.flush()) action();
  }

  const date = new Date(entry.occurredAt).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <PageWrapper
      hideLeft={!editing}
      onPageLeft={editing ? () => leave(onExit) : undefined}
      onPageRight={keep}
      disabledRight={busy || empty || length > limit || conflict}
      rightLabel={editing ? "save this page" : "keep this page"}
      leftLabel="go back"
      downLabel="return home"
      onPageDown={editing ? undefined : () => leave(onDown)}
      disabledVertical={busy}
      scrollLayout={{
        label: "free writing",
        header: (
          <>
            <AmbientSound />
            <h1>write.</h1>
            <p className="home-date">{date}</p>
            <div className="divider" />
          </>
        ),
        footer: editing ? (
          <NavBar
            middle={
              <button
                type="button"
                className="nav-link original-plain-button"
                onClick={() => leave(onExit)}
              >
                go back
              </button>
            }
          />
        ) : (
          <JournalNav />
        ),
      }}
    >
      <div className={`free-write${writing ? " writing" : ""}`}>
        <label className="millio-sr-only" htmlFor="free-write-text">
          write freely
        </label>
        <textarea
          id="free-write-text"
          value={entry.body}
          placeholder="start writing..."
          aria-invalid={length > limit}
          aria-describedby="free-write-hint"
          onBlur={() => {
            setWriting(false);
            void writer.flush();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setWriting(false);
          }}
          onChange={(event) => write(event.currentTarget.value)}
        />
        <p id="free-write-hint" className="free-write-hint">
          {length > limit * 0.95 ? (
            <span className={length > limit ? "over-limit" : undefined}>
              {length}/{limit}
            </span>
          ) : empty ? (
            "no prompts. just the page."
          ) : (
            "turn the page when you’re done."
          )}
        </p>
        <div role="status" className="free-write-status">
          {error ||
            (status === "error" ? (
              "your draft could not be saved. keep this page open."
            ) : kept ? (
              <>
                page kept.{" "}
                <a href={`#${entryHash(kept)}`}>read it in your journey</a>
              </>
            ) : status === "draft" ? (
              journal.mode === "demo" ? (
                "draft saved in this tab"
              ) : journal.durable ? (
                "draft saved on this device"
              ) : (
                "draft in this signed-in tab"
              )
            ) : null)}
        </div>
      </div>
    </PageWrapper>
  );
}
