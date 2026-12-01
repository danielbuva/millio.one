import { useEffect, useRef, useState } from "react";
import type { EntryKind } from "@/convex/model";
import type { Journal } from "@/hooks/journal/provider";
import { Glyph } from "./Illustration";
import { EntryList, RowsSkeleton } from "./EntryList";
import { entryDate, kindNames, kinds } from "./presentation";

export function History({ journal }: { journal: Journal }) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<EntryKind>();
  const filter = useRef(journal.setFilter);
  useEffect(() => {
    filter.current = journal.setFilter;
  }, [journal.setFilter]);
  useEffect(() => {
    const timer = window.setTimeout(
      () => filter.current(search.trim(), kind),
      220,
    );
    return () => window.clearTimeout(timer);
  }, [search, kind]);
  useEffect(() => () => filter.current(""), []);
  const groups = Map.groupBy(journal.entries, (entry) =>
    entryDate(entry, { month: "long", year: "numeric" }),
  );
  return (
    <>
      <header className="j-heading">
        <p className="j-kicker">Your journal</p>
        <h1 tabIndex={-1}>History.</h1>
      </header>
      <div className="j-filters">
        <label className="j-search">
          <Glyph name="search" size={18} />
          <input
            type="search"
            aria-label="Search entries"
            placeholder="Search entries"
            value={search}
            maxLength={120}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          <span className="j-sr">Filter by entry type</span>
          <select
            value={kind ?? ""}
            onChange={(e) =>
              setKind(kinds.find((value) => value === e.target.value))
            }
          >
            <option value="">All entries</option>
            {kinds.map((k) => (
              <option value={k} key={k}>
                {kindNames[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!search && !kind && journal.drafts.length > 0 && (
        <section className="j-section">
          <div className="j-section-title">
            <h2>Unfinished pages</h2>
          </div>
          <EntryList entries={journal.drafts} draft />
        </section>
      )}
      {journal.loading ? (
        <RowsSkeleton />
      ) : groups.size ? (
        Array.from(groups, ([month, entries]) => (
          <section className="j-section" key={month}>
            <div className="j-section-title">
              <h2>{month}</h2>
            </div>
            <EntryList entries={entries} />
          </section>
        ))
      ) : (
        <p className="j-empty">
          {search || kind
            ? "No entries match this search. Try another word or entry type."
            : "Your journal is ready for its first page."}
        </p>
      )}
      {journal.more && (
        <button
          type="button"
          className="j-secondary"
          onClick={journal.loadMore}
        >
          Load earlier entries
        </button>
      )}
    </>
  );
}
