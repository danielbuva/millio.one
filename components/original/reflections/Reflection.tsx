"use client";
import { lazy, startTransition, useEffect, useRef, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { afterPaint } from "../after-paint";
import { PageWrapper } from "@/components/original/Layout";
import type { DraftWriter } from "@/components/journal/draft-writer";
import { useDraft } from "@/components/journal/use-draft";
import { Descriptions, Scale } from "./Choices";
import { BreatheOffer, Completion, WritePage } from "./Pages";
import {
  chooseItem,
  initReflection,
  steps,
  validStep,
  type ReflectionEntry,
  type ReflectionKind,
} from "./ritual";
import "./reflections.css";

// The original illustrations and response catalog aren't used on the rating
// page. Fetch them while the reader considers the first question.
export const preloadDetails = () => import("./ReflectionDetails");
const Origins = lazy(async () => ({
  default: (await preloadDetails()).Origins,
}));
const ResponsePage = lazy(async () => ({
  default: (await preloadDetails()).ResponsePage,
}));

interface Props {
  kind: ReflectionKind;
  entry?: JournalEntry;
  registerWriter: (writer: DraftWriter) => () => void;
  onExit: () => void;
  onComplete: (entry: JournalEntry) => void;
}

export function Reflection({
  kind,
  entry: restored,
  registerWriter,
  onExit,
  onComplete,
}: Props) {
  const journal = useJournal();
  useEffect(() => {
    return afterPaint(() => {
      void preloadDetails().catch(() => {});
    });
  }, []);
  const [entry, setEntry] = useState(() => initReflection(kind, restored));
  const { original, writer, status } = useDraft(restored ?? entry, journal);
  useEffect(() => registerWriter(writer), [registerWriter, writer]);
  const order = steps[kind];
  const [index, setIndex] = useState(() =>
    Math.max(0, Math.min(entry.reflection.page ?? 0, order.indexOf("second"))),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);
  const step = order[index];
  const conflict = journal.conflicts.some(
    (item) => item.mine.entryId === entry.entryId,
  );

  function change(next: ReflectionEntry, at = index) {
    if (busyRef.current) return;
    const draft = { ...next, reflection: { ...next.reflection, page: at } };
    setEntry(draft);
    writer.change(draft);
    setError("");
  }
  async function commit(next: ReflectionEntry) {
    if (busyRef.current || conflict) return false;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await writer.flush();
      const { page: _page, ...reflection } = next.reflection;
      const saved = { ...next, reflection };
      await journal.save(saved, original.current);
      const accepted = {
        ...saved,
        version: saved.version + 1,
        updatedAt: Date.now(),
      };
      original.current = accepted;
      setEntry(accepted);
      writer.complete();
      return true;
    } catch {
      setError(
        "your entry is still open. check your connection or storage and try again.",
      );
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  function move(at: number) {
    if (busyRef.current) return;
    // Completion and the breathing offer belong to the persisted entry.
    // Earlier pages remain recoverable edits of that same entry.
    if (at < order.indexOf("complete")) change(entry, at);
    window.scrollTo(0, 0);
    // Only the detail pages can suspend. Switch between writing prompts
    // synchronously so the next keystroke can't edit the previous answer.
    if (order[at] === "origin" || order[at] === "response")
      startTransition(() => setIndex(at));
    else setIndex(at);
  }
  async function back() {
    if (index > 0) {
      move(index - 1);
      return;
    }
    if (await writer.flush()) onExit();
  }
  async function next() {
    if (busyRef.current || !validStep(entry, step) || conflict) return;
    if (index === order.length - 1) {
      onComplete(entry);
      return;
    }
    if (step === "second" && !(await commit(entry))) return;
    move(index + 1);
  }
  function currentPage() {
    switch (step) {
      case "origin":
        return (
          <Origins
            entry={entry}
            toggle={(name) => change(chooseItem(entry, "origin", name))}
          />
        );
      case "description":
        return (
          <Descriptions
            entry={entry}
            toggle={(name) => change(chooseItem(entry, "description", name))}
          />
        );
      case "first":
      case "second": {
        const answerIndex = step === "first" ? 0 : 1;
        return (
          <WritePage
            entry={entry}
            index={answerIndex}
            flush={() => writer.flush()}
            write={(response) =>
              change({
                ...entry,
                answers: entry.answers.map((a, i) =>
                  i === answerIndex ? { ...a, response } : a,
                ),
              })
            }
          />
        );
      }
      case "response":
        return <ResponsePage description={entry.reflection.description} />;
      case "complete":
        return (
          <Completion
            entry={entry}
            answer={(prepared) =>
              commit({
                ...entry,
                reflection: { ...entry.reflection, prepared },
              })
            }
          />
        );
      case "breathe":
        return (
          <BreatheOffer
            accept={() => {
              window.location.hash = "breathe";
            }}
            decline={() => {
              window.location.hash = "journey";
            }}
          />
        );
      default:
        return <Scale entry={entry} field={step} change={change} />;
    }
  }
  function rescue() {
    const blob = new Blob([JSON.stringify(entry, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "millio-reflection-draft.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <PageWrapper
      onPageLeft={back}
      onPageRight={next}
      disabledLeft={busy}
      disabledRight={busy || !validStep(entry, step) || conflict}
    >
      <div className="ritual-flow">
        <div
          className="page-indicator-container"
          role="img"
          aria-label={`page ${index + 1} of ${order.length}`}
        >
          {order.map((page, i) => (
            <span
              aria-hidden="true"
              className={`page-indicator${i === index ? " active-indicator" : ""}`}
              key={page}
            />
          ))}
        </div>
        <div className="check-in-wrapper">
          <div className="page-container" key={step}>
            {currentPage()}
          </div>
        </div>
        <span className="ritual-sr" aria-live="polite">
          page {index + 1} of {order.length}
        </span>
        {(error || status === "error") && (
          <div className="ritual-message" role="alert">
            {error || "your draft could not be saved. keep this page open."}{" "}
            <button type="button" onClick={() => writer.flush()}>
              retry draft
            </button>{" "}
            <button type="button" onClick={rescue}>
              download a copy
            </button>
          </div>
        )}
        {(step === "first" || step === "second") &&
          !error &&
          status === "draft" && (
            <small className="ritual-save" role="status">
              {journal.mode === "demo"
                ? "draft saved in this tab"
                : journal.durable
                  ? "draft saved on this device"
                  : "draft in this signed-in tab"}
            </small>
          )}
      </div>
    </PageWrapper>
  );
}
