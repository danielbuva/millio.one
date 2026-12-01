import { useState } from "react";
import type { JournalEntry } from "@/convex/model";
import type { Journal } from "@/hooks/journal/provider";
import { displayTitle, formatSession, moodNames } from "./presentation";

function Version({
  entry,
  label,
}: {
  entry: JournalEntry | null;
  label: string;
}) {
  return (
    <div className="j-version">
      <h3>{label}</h3>
      {entry ? (
        <>
          <strong>{displayTitle(entry)}</strong>
          {entry.mood && <p>{moodNames[entry.mood - 1]}</p>}
          {entry.durationSeconds && (
            <p>{formatSession(entry.durationSeconds)} of breathing</p>
          )}
          {entry.answers.map((a) => (
            <p key={a.prompt}>
              <b>{a.prompt}</b>
              <br />
              {a.response}
            </p>
          ))}
          <p>{entry.body}</p>
        </>
      ) : (
        <p>This entry was deleted.</p>
      )}
    </div>
  );
}
export function SyncNotice({ journal }: { journal: Journal }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const conflict = journal.conflicts[0];
  async function resolve(choice: "remote" | "copy") {
    if (!conflict) return;
    setBusy(true);
    setError("");
    try {
      await journal.resolve(conflict.operationId, choice);
    } catch {
      setError("Both versions are still available. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (conflict)
    return (
      <aside className="j-notice" aria-label="Conflicting edits">
        <h2>Two versions of this page.</h2>
        <p>
          The saved entry changed while you were editing. Compare both versions
          before choosing.
        </p>
        <details>
          <summary>Compare versions</summary>
          <div className="j-versions">
            <Version entry={conflict.mine} label="Your pending version" />
            <Version entry={conflict.current} label="Latest saved version" />
          </div>
        </details>
        <button
          type="button"
          className="j-secondary"
          disabled={busy}
          onClick={() => resolve("copy")}
        >
          Keep mine as a separate entry
        </button>
        <button
          type="button"
          className="j-text-button"
          disabled={busy}
          onClick={() => resolve("remote")}
        >
          Discard mine and use latest
        </button>
        {error && <p role="alert">{error}</p>}
      </aside>
    );
  if (journal.status === "error")
    return (
      <aside className="j-notice" aria-label="Storage or synchronization error">
        <p>
          Changes could not be saved or synchronized. Keep this tab open and
          check your connection and device storage.
        </p>
        <button type="button" className="j-secondary" onClick={journal.retry}>
          Retry
        </button>
      </aside>
    );
  if (journal.status === "offline" || journal.pendingCount > 0)
    return (
      <aside className="j-notice" role="status">
        <p>
          {journal.status === "offline" ? "You’re offline. " : ""}
          {journal.pendingCount
            ? `${journal.pendingCount} ${journal.pendingCount === 1 ? "change" : "changes"} waiting to sync. ${journal.durable ? "Saved on this device." : "Keep this tab open."}`
            : journal.durable
              ? "Showing recent entries available on this device."
              : "Keep this tab open to retain unsaved drafts."}
        </p>
      </aside>
    );
  return null;
}
