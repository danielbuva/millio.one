import { useEffect, useRef, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import type { Journal } from "@/hooks/journal/provider";
import { DraftWriter, type DraftStatus } from "./draft-writer";

export function useDraft(initial: JournalEntry, journal: Journal) {
  const original = useRef(initial);
  const save = useRef(journal.saveDraft);
  const [status, setStatus] = useState<DraftStatus>("clean");
  const [writer] = useState(
    () =>
      new DraftWriter(
        (entry) => save.current(entry, original.current),
        setStatus,
      ),
  );
  useEffect(() => {
    save.current = journal.saveDraft;
  }, [journal.saveDraft]);

  useEffect(() => {
    function flush() {
      writer.flush();
    }
    function hidden() {
      if (document.hidden) flush();
    }
    function unloading(event: BeforeUnloadEvent) {
      if (!writer.needsFlush) return;
      flush();
      event.preventDefault();
      event.returnValue = true;
    }
    function anchor(event: MouseEvent) {
      if (
        !writer.needsFlush ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const target =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(target instanceof HTMLAnchorElement) ||
        target.download ||
        target.target === "_blank"
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      writer.flush().then((ok) => {
        if (ok && target.isConnected) target.click();
      });
    }
    document.addEventListener("click", anchor, true);
    window.addEventListener("beforeunload", unloading);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("click", anchor, true);
      window.removeEventListener("beforeunload", unloading);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      if (writer.needsFlush) flush();
    };
  }, [writer]);
  return { original, writer, status };
}
