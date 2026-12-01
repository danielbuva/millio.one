import { useSyncExternalStore } from "react";
import type { Journal } from "@/hooks/journal/provider";
import type { EntryKind } from "@/convex/model";
import { EntryList, RowsSkeleton } from "./EntryList";
import { Glyph } from "./Illustration";
import { kindNames } from "./presentation";

function localDate() {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
}
function watchDate(update: () => void) {
  const timer = window.setInterval(update, 60_000);
  window.addEventListener("focus", update);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", update);
  };
}
const serverDate = () => "Your journal";

export function Today({
  journal,
  start,
}: {
  journal: Journal;
  start: (kind: EntryKind) => void;
}) {
  const date = useSyncExternalStore(watchDate, localDate, serverDate);
  return (
    <>
      <header className="j-heading">
        <p className="j-kicker">{date}</p>
        <h1 tabIndex={-1}>Today.</h1>
      </header>
      <section className="j-daily-feature" aria-labelledby="j-daily-prompt">
        <div className="j-cover-copy">
          <p className="j-kicker">
            <Glyph name="daily" size={17} />
            Daily reflection
          </p>
          <h2 id="j-daily-prompt">What deserves your attention today?</h2>
          <button
            type="button"
            className="j-primary"
            onClick={() => start("daily")}
          >
            Begin daily reflection <Glyph name="arrow" size={16} />
          </button>
        </div>
        <div className="j-plate" aria-hidden="true" />
      </section>
      <div className="j-quick-actions">
        {(["mood", "nightly", "breathing"] as const).map((kind) => (
          <button type="button" key={kind} onClick={() => start(kind)}>
            <Glyph name={kind} />
            <span>{kindNames[kind]}</span>
            <span aria-hidden="true">↗</span>
          </button>
        ))}
      </div>
      {journal.drafts.length > 0 && (
        <section className="j-section">
          <div className="j-section-title">
            <h2>Unfinished pages</h2>
          </div>
          <EntryList entries={journal.drafts} draft />
        </section>
      )}
      <section className="j-section">
        <div className="j-section-title">
          <h2>Recent entries</h2>
          <a href="#history">
            View history <Glyph name="arrow" size={15} />
          </a>
        </div>
        {journal.loading ? (
          <RowsSkeleton />
        ) : journal.entries.length ? (
          <EntryList entries={journal.entries.slice(0, 3)} />
        ) : (
          <p className="j-empty">Your first entry will appear here.</p>
        )}
      </section>
    </>
  );
}
