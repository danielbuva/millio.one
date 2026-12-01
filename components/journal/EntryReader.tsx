import { useState } from "react";
import type { JournalEntry } from "@/convex/model";
import type { Journal } from "@/hooks/journal/provider";
import { Glyph, MoodFace } from "./Illustration";
import {
  displayTitle,
  entryDate,
  formatSession,
  goTo,
  kindNames,
  moodNames,
} from "./presentation";

export function EntryReader({
  entry,
  journal,
}: {
  entry: JournalEntry;
  journal: Journal;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    setBusy(true);
    try {
      await journal.remove(entry);
      goTo("history");
    } catch {
      setError(
        "Your entry could not be deleted. Check your connection and try again.",
      );
      setBusy(false);
    }
  }
  return (
    <article className="j-reader">
      <a href="#history" className="j-back">
        <Glyph name="back" size={16} />
        History
      </a>
      <header className="j-heading">
        <p className="j-kicker">
          <Glyph name={entry.kind} size={17} />
          {kindNames[entry.kind]}
        </p>
        <h1 tabIndex={-1}>{displayTitle(entry)}</h1>
        <p className="j-date">
          {entryDate(entry, {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
            timeZoneName: "short",
          })}
        </p>
      </header>
      {entry.mood && (
        <div className="j-read-mood">
          <MoodFace score={entry.mood} />
          Feeling {moodNames[entry.mood - 1]?.toLowerCase()}
        </div>
      )}
      {entry.kind === "breathing" && (
        <p className="j-read-mood">
          <Glyph name="breathing" />
          {formatSession(entry.durationSeconds ?? 0)} of breathing{" "}
          {entry.paceSeconds ? `· ${entry.paceSeconds} seconds per phase` : ""}
        </p>
      )}
      {entry.answers
        .filter((a) => a.response.trim())
        .map((a) => (
          <section className="j-answer" key={a.prompt}>
            <h2>{a.prompt}</h2>
            <p>{a.response}</p>
          </section>
        ))}
      {entry.body && <p className="j-prose">{entry.body}</p>}
      <div className="j-reader-actions">
        <a href={`#edit/${entry.entryId}`} className="j-secondary">
          <Glyph name="edit" size={16} />
          Edit entry
        </a>
        <button
          type="button"
          className="j-text-button"
          onClick={() => setConfirm(true)}
        >
          Delete entry
        </button>
      </div>
      {confirm && (
        <div className="j-confirm">
          <p>Delete this entry from your journal?</p>
          <button type="button" disabled={busy} onClick={remove}>
            Confirm delete
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            Keep entry
          </button>
        </div>
      )}
      {error && (
        <p className="j-error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}
