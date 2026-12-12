"use client";

import { memo, useMemo, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { JournalNav } from "../JournalHome";
import { Entry } from "../Journey";
import { groupByDay } from "../journey-data";
import { PageWrapper } from "../Layout";
import {
  activities,
  adjacentMonth,
  calendarKey,
  emptyFilters,
  monthDays,
  searchEntries,
  type SearchFilters,
} from "./archive-data";
import "./archive.css";

export interface ArchiveView {
  selected: string;
  filters: SearchFilters;
}

type ArchivePage = "calendar" | "search" | "bookmarks";

// Keep the long-date formatter off the startup path until an archive opens.
let fullDate: Intl.DateTimeFormat | undefined;
function dateLabel(date: Date) {
  fullDate ??= new Intl.DateTimeFormat("en-US", { dateStyle: "long" });
  return fullDate.format(date);
}

const DateHeading = memo(function DateHeading({ day }: { day: string }) {
  return (
    <h2 className="entry-date">
      {dateLabel(new Date(`${day}T12:00:00`)).toLowerCase()}
    </h2>
  );
});

const week = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function countLabel(count: number) {
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}

function Calendar({
  days,
  selected,
  today,
  select,
}: {
  days: Map<string, JournalEntry[]>;
  selected: string;
  today: string;
  select: (day: string) => void;
}) {
  const month = selected.slice(0, 7);
  const { first, offset, dates, next, heading } = useMemo(() => {
    const { first, offset, dates } = monthDays(`${month}-01`);
    return {
      first,
      offset,
      dates: dates.map((date) => ({
        key: calendarKey(date),
        number: date.getDate(),
        label: dateLabel(date),
      })),
      next: adjacentMonth(first, 1),
      heading: first
        .toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        })
        .toLowerCase(),
    };
  }, [month]);
  // An entry made while travelling can already be in the next month.
  const laterEntries = useMemo(() => {
    if (next <= today) return true;
    for (const key of days.keys()) if (key >= next) return true;
    return false;
  }, [days, next, today]);
  return (
    <div className="archive-calendar">
      <div className="archive-month">
        <button
          type="button"
          aria-label="previous month"
          onClick={() => select(adjacentMonth(first, -1))}
        >
          ‹
        </button>
        <h2 aria-live="polite">{heading}</h2>
        <button
          type="button"
          aria-label="next month"
          disabled={!laterEntries}
          onClick={() => select(next)}
        >
          ›
        </button>
      </div>
      <div className="archive-grid">
        {week.map((name) => (
          <span key={name} aria-hidden="true">
            {name[0]}
          </span>
        ))}
        {dates.map(({ key, number, label }, index) => {
          const count = days.get(key)?.length ?? 0;
          return (
            <button
              key={key}
              type="button"
              style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
              data-date={key}
              data-filled={count > 0 || undefined}
              aria-label={`${label}, ${countLabel(count)}`}
              aria-current={key === today ? "date" : undefined}
              aria-pressed={key === selected}
              onClick={() => select(key)}
            >
              {number}
            </button>
          );
        })}
      </div>
      <div className="archive-key">
        <span>days with entries</span>
        <button type="button" onClick={() => select(today)}>
          today
        </button>
      </div>
    </div>
  );
}

function Search({
  entries,
  filters,
  change,
}: {
  entries: JournalEntry[];
  filters: SearchFilters;
  change: (filters: SearchFilters) => void;
}) {
  const feelings = useMemo(() => {
    const options = new Set(
      entries.flatMap((entry) => entry.reflection?.description ?? []),
    );
    if (filters.feeling) options.add(filters.feeling);
    return [...options].sort();
  }, [entries, filters.feeling]);
  return (
    <search className="archive-search">
      <input
        type="search"
        aria-label="search entries"
        autoComplete="off"
        spellCheck={false}
        placeholder="search your entries"
        value={filters.text}
        onChange={(event) => change({ ...filters, text: event.target.value })}
      />
      <label>
        activity
        <select
          value={filters.activity}
          onChange={(event) =>
            change({ ...filters, activity: event.target.value })
          }
        >
          <option value="">all</option>
          {Object.entries(activities).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        feeling
        <select
          value={filters.feeling}
          onChange={(event) =>
            change({ ...filters, feeling: event.target.value })
          }
        >
          <option value="">all</option>
          {feelings.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        date{!filters.date && <span aria-hidden="true"> · any day</span>}
        <input
          type="date"
          aria-label="date"
          value={filters.date}
          onChange={(event) => change({ ...filters, date: event.target.value })}
        />
      </label>
      <button type="button" onClick={() => change(emptyFilters)}>
        clear filters
      </button>
    </search>
  );
}

const emptyMessages = {
  calendar: "no entries for this day.",
  search: "no matching entries.",
  bookmarks: "no bookmarks yet. open an entry to bookmark it.",
};

export function Archive({
  page,
  now,
  onBack,
  viewRef,
}: {
  page: ArchivePage;
  now: Date;
  onBack: () => void;
  viewRef?: { current: ArchiveView | null };
}) {
  const journal = useJournal();
  const today = calendarKey(now);
  // Returning from reading an entry restores this view within the journal.
  // Search terms never enter browser history, storage or a request.
  const [view, setView] = useState<ArchiveView>(
    () => viewRef?.current ?? { selected: today, filters: emptyFilters },
  );
  function update(next: ArchiveView) {
    setView(next);
    if (viewRef) viewRef.current = next;
  }

  const { entries, more, loading, status, bookmarks } = journal;
  // Only index matching candidates as text is entered. The cache belongs to
  // this view, and replacing a saved entry naturally invalidates its text.
  const [index] = useState(() => new WeakMap<JournalEntry, string>());
  const calendar = useMemo(
    () => (page === "calendar" ? groupByDay(entries) : null),
    [page, entries],
  );
  const matches = useMemo(() => {
    if (calendar) return calendar.get(view.selected) ?? [];
    if (page === "search") return searchEntries(entries, view.filters, index);
    const saved = new Set(bookmarks);
    return entries.filter((entry) => saved.has(entry.entryId));
  }, [page, calendar, entries, view, index, bookmarks]);
  const grouped = useMemo(() => groupByDay(matches), [matches]);
  const waiting = loading || (page === "bookmarks" && journal.keepsakesLoading);
  const partial =
    status === "offline" ||
    ((more || journal.loadingMore) &&
      (page !== "bookmarks" || matches.length < bookmarks.length));
  const empty = partial
    ? "no matches in the entries open here."
    : emptyMessages[page];

  return (
    <PageWrapper
      hideLeft
      hideRight
      onPageDown={onBack}
      downLabel="return to journey"
      scrollLayout={{
        label: `${page} results`,
        header: (
          <>
            <h1>{page}.</h1>
            <div className="divider" />
          </>
        ),
        footer: <JournalNav />,
      }}
    >
      {calendar && (
        <Calendar
          days={calendar}
          today={today}
          selected={view.selected}
          select={(selected) => update({ ...view, selected })}
        />
      )}
      {page === "search" && (
        <Search
          entries={entries}
          filters={view.filters}
          change={(filters) => update({ ...view, filters })}
        />
      )}
      <p className="archive-status" role="status">
        {waiting
          ? "opening your journal…"
          : matches.length
            ? countLabel(matches.length)
            : empty}
      </p>
      {!waiting && partial && (
        <p className="archive-status">
          {status === "offline" ? (
            "only entries on this device are available offline."
          ) : (
            <>
              {page === "bookmarks"
                ? `showing ${matches.length} of ${bookmarks.length} bookmarks.`
                : `looking through the latest ${countLabel(entries.length)}.`}{" "}
              <button
                type="button"
                className="more-pages"
                onClick={journal.loadMore}
                disabled={journal.loadingMore}
              >
                {journal.loadingMore
                  ? "opening older entries…"
                  : "load older entries"}
              </button>
            </>
          )}
        </p>
      )}
      <div className="days">
        {[...grouped].map(([day, rows]) => (
          <section className="date-group" key={day}>
            <DateHeading day={day} />
            <div className="entries">
              {rows.map((entry) => (
                <Entry key={entry.entryId} entry={entry} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </PageWrapper>
  );
}
