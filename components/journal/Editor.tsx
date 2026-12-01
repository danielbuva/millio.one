import { useRef, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import type { Journal } from "@/hooks/journal/provider";
import { useDraft } from "./use-draft";
import { Glyph, MoodFace } from "./Illustration";
import { goTo, hasContent, kindNames, moodNames } from "./presentation";

const optionalFields = {
  daily: [
    "How was your sleep?",
    "How motivated do you feel?",
    "What will you focus on?",
    "Do you feel prepared for the day?",
  ],
  nightly: [
    "How rested did you feel today?",
    "How stressful was your day?",
    "How productive did you feel?",
    "Which feelings showed up?",
    "Do you feel ready for tomorrow?",
  ],
  mood: ["Which words describe this feeling?", "Where did it come from?"],
  breathing: [],
};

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
  function answer(index: number, response: string) {
    change({
      ...entry,
      answers: entry.answers.map((item, i) =>
        i === index ? { ...item, response } : item,
      ),
    });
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
        ].join("").length > 64000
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
  const additions = optionalFields[entry.kind].filter(
    (prompt) => !entry.answers.some((a) => a.prompt === prompt),
  );
  const statusText =
    status === "error"
      ? "Draft storage failed. Keep this page open."
      : status === "writing"
        ? "Saving draft…"
        : !durable
          ? "Draft stays in this tab"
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
          {entry.answers.map((item, index) => (
            <label key={item.prompt} className="j-field">
              <span>{item.prompt}</span>
              <textarea
                rows={3}
                maxLength={6000}
                value={item.response}
                placeholder="Start writing…"
                onChange={(e) => answer(index, e.target.value)}
              />
            </label>
          ))}
          <label className="j-field">
            <span>
              What’s on your mind? <small>Free writing</small>
            </span>
            <textarea
              rows={4}
              maxLength={20000}
              value={entry.body}
              placeholder="A thought, a detail, a few words…"
              onChange={(e) => change({ ...entry, body: e.target.value })}
            />
          </label>
          {additions.length > 0 && (
            <label className="j-field j-add-prompt">
              <span>Add a prompt</span>
              <select
                value=""
                onChange={(event) => {
                  const prompt = event.target.value;
                  if (additions.includes(prompt))
                    change({
                      ...entry,
                      answers: [...entry.answers, { prompt, response: "" }],
                    });
                }}
              >
                <option value="">Choose an optional prompt</option>
                {additions.map((prompt) => (
                  <option key={prompt}>{prompt}</option>
                ))}
              </select>
            </label>
          )}
        </fieldset>
        {!durable && (
          <p className="j-help">
            For draft recovery after closing this tab, enable offline storage in{" "}
            <a href="#settings">Preferences</a>.
          </p>
        )}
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
