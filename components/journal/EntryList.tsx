import type { JournalEntry } from "@/convex/model";
import { Glyph } from "./Illustration";
import { displayTitle, entryDate, firstLine, kindNames } from "./presentation";

export function EntryList({
  entries,
  draft = false,
}: {
  entries: JournalEntry[];
  draft?: boolean;
}) {
  return (
    <ul className="j-list">
      {entries.map((entry) => (
        <li key={entry.entryId}>
          <a href={`#${draft ? "edit" : "entry"}/${entry.entryId}`}>
            <span className={`j-entry-mark j-${entry.kind}`}>
              <Glyph name={entry.kind} size={20} />
            </span>
            <span className="j-row-copy">
              <span className="j-entry-meta">
                {draft ? "Draft" : kindNames[entry.kind]}{" "}
                <span aria-hidden="true">·</span>{" "}
                {entryDate(entry, { month: "short", day: "numeric" })}
              </span>
              <strong>{displayTitle(entry)}</strong>
              <span className="j-excerpt">{firstLine(entry)}</span>
            </span>
            <Glyph name="arrow" size={18} />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function RowsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading entries"
      aria-busy="true"
      className="j-list j-skeleton"
    >
      <div />
      <div />
      <div />
    </div>
  );
}
