import { useRef, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import type { Journal } from "@/hooks/journal/provider";
import { WritingFields } from "./WritingFields";
import { useDraft } from "./use-draft";
import { Glyph, MoodFace } from "./Illustration";
import { goTo, hasContent, kindNames, moodNames } from "./presentation";

export function Editor({
  initial,
  journal,
}: {
  initial: JournalEntry;
  journal: Journal;
}) {
  const [entry, setEntry] = useState(initial);
  const { original, writer, status } = useDraft(initial, journal);
  const [saving, setSaving] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const dirty = status !== "clean";
  const durable = journal.mode === "demo" || journal.durable;

  function change(next: JournalEntry) {
    if (submitting.current) return;
    setEntry(next);
    setError("");
    writer.change(next);
  }
  async function finish() {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      await writer.flush();
      if (
        [
          entry.title,
          entry.body,
          ...entry.answers.flatMap((a) => [a.prompt, a.response]),
        ]
          .filter(Boolean)
          .join("\n").length > 64000
      ) {
        setError(
          "This entry is over the 64,000-character limit. Keep part of it in a separate entry, then try again.",
        );
        return;
      }
      await journal.save(entry, original.current);
      writer.complete();
      goTo("history");
    } catch {
      setError(
        "Your entry is still open. Check your connection or device storage, then try again.",
      );
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }
  async function discard() {
    submitting.current = true;
    setSaving(true);
    try {
      await writer.flush();
      await journal.discardDraft(entry.entryId, original.current);
      writer.complete();
      goTo(entry.version > 0 ? `entry/${entry.entryId}` : "today");
    } catch {
      setError("The draft could not be removed. Try again.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }
  const statusText =
    status === "error"
      ? "Draft storage failed. Keep this page open."
      : status === "writing"
        ? "Saving draft…"
        : !durable
          ? "Draft stays in this signed-in tab"
          : status === "draft" ||
              journal.drafts.some((d) => d.entryId === entry.entryId)
            ? journal.mode === "demo"
              ? "Draft saved in this tab"
              : "Draft saved on this device"
            : journal.mode === "demo"
              ? "Draft saves in this tab"
              : "Draft saves on this device";
  return (
    <article className="j-editor">
      <a className="j-back" href="#today">
        <Glyph name="back" size={16} />
        Today
      </a>
      <header className="j-heading">
        <p className="j-kicker">
          <Glyph name={entry.kind} size={16} />{" "}
          {entry.version ? "Edit entry" : "New entry"}
        </p>
        <h1 tabIndex={-1}>{kindNames[entry.kind]}.</h1>
      </header>
      {!durable && (
        <p className="j-help">
          To recover drafts after closing this tab or signing in again, enable
          offline storage in <a href="#settings">Preferences</a>.
        </p>
      )}
      <form
        onBlur={() => writer.flush()}
        onSubmit={(event) => {
          event.preventDefault();
          finish().catch(() =>
            setError("Your entry is still open. Please try again."),
          );
        }}
      >
        <fieldset className="j-form-fields" disabled={saving}>
          {entry.kind === "mood" && (
            <fieldset className="j-mood-picker">
              <legend>How are you feeling?</legend>
              <div>
                {moodNames.map((name, index) => (
                  <label
                    key={name}
                    className={entry.mood === index + 1 ? "chosen" : ""}
                  >
                    <input
                      type="radio"
                      name="mood"
                      checked={entry.mood === index + 1}
                      onChange={() => change({ ...entry, mood: index + 1 })}
                    />
                    <MoodFace score={index + 1} />
                    <span>{name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className="j-field j-title-field">
            <span>
              Title <small>Optional</small>
            </span>
            <input
              type="text"
              maxLength={160}
              value={entry.title}
              placeholder="Give this page a name"
              onChange={(e) => change({ ...entry, title: e.target.value })}
            />
          </label>
          {entry.kind === "mood" ? (
            <details
              className="j-mood-notes"
              open={
                original.current.version > 0 ||
                Boolean(original.current.body) ||
                original.current.answers.some((a) => a.response.trim())
              }
            >
              <summary>Add a reflection</summary>
              <WritingFields entry={entry} change={change} />
            </details>
          ) : (
            <WritingFields entry={entry} change={change} />
          )}
        </fieldset>
        {status === "error" && (
          <div className="j-notice">
            <p>
              Your latest text is still in this editor. Save a copy before
              closing the tab.
            </p>
            <button
              type="button"
              className="j-secondary"
              onClick={() => {
                const file = new Blob([JSON.stringify(entry, null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(file);
                const a = document.createElement("a");
                a.href = url;
                a.download = "millio-recovered-draft.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              Download draft
            </button>{" "}
            <button
              type="button"
              className="j-text-button"
              onClick={() => writer.flush()}
            >
              Retry draft save
            </button>
          </div>
        )}
        {error && (
          <p className="j-error" role="alert">
            {error}
          </p>
        )}
        <footer className="j-editor-footer">
          <span role="status" className="j-save-state">
            {statusText}
          </span>
          <button
            type="submit"
            className="j-primary"
            disabled={
              saving ||
              !hasContent(entry) ||
              (entry.kind === "mood" && !entry.mood)
            }
          >
            {saving ? "Saving…" : "Done"} <Glyph name="arrow" size={16} />
          </button>
        </footer>
        {(dirty || journal.drafts.some((d) => d.entryId === entry.entryId)) &&
          (discarding ? (
            <div className="j-confirm">
              <p>Discard these draft changes?</p>
              <button type="button" disabled={saving} onClick={discard}>
                Discard changes
              </button>
              <button type="button" onClick={() => setDiscarding(false)}>
                Keep writing
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="j-text-button"
              onClick={() => setDiscarding(true)}
            >
              Discard draft
            </button>
          ))}
      </form>
    </article>
  );
}
