"use client";

import { useState } from "react";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { JournalNav } from "../JournalHome";
import { Entry } from "../Journey";
import { PageWrapper } from "../Layout";
import {
  activities,
  adjacentMonth,
  calendarKey,
  dayOf,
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

const fullDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });
const week = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function countLabel(count: number) {
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}

function Calendar({
  entries,
  selected,
  today,
  select,
}: {
  entries: JournalEntry[];
  selected: string;
  today: string;
  select: (day: string) => void;
}) {
  const { first, offset, dates } = monthDays(selected);
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const key = dayOf(entry);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const next = adjacentMonth(first, 1);
  // An entry made while travelling can already be in the next month.
  const laterEntries = Array.from(counts.keys()).some((key) => key >= next);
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
        <h2 aria-live="polite">
          {first
            .toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })
            .toLowerCase()}
        </h2>
        <button
          type="button"
          aria-label="next month"
          disabled={next > today && !laterEntries}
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
        {dates.map((date, index) => {
          const key = calendarKey(date);
          const count = counts.get(key) ?? 0;
          return (
            <button
              key={key}
              type="button"
              style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
              data-date={key}
              data-filled={count > 0 || undefined}
              aria-label={`${fullDate.format(date)}, ${countLabel(count)}`}
              aria-current={key === today ? "date" : undefined}
              aria-pressed={key === selected}
              onClick={() => select(key)}
            >
              {date.getDate()}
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
  const feelings = new Set(
    entries.flatMap((entry) => entry.reflection?.description ?? []),
  );
  if (filters.feeling) feelings.add(filters.feeling);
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
          {[...feelings].sort().map((name) => (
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
  const saved = new Set(bookmarks);
  const matches =
    page === "search"
      ? searchEntries(entries, view.filters)
      : page === "calendar"
        ? entries.filter((entry) => dayOf(entry) === view.selected)
        : entries.filter((entry) => saved.has(entry.entryId));
  const grouped = new Map<string, JournalEntry[]>();
  for (const entry of matches) {
    const key = dayOf(entry);
    const group = grouped.get(key) ?? [];
    group.push(entry);
    grouped.set(key, group);
  }
  const waiting = loading || (page === "bookmarks" && journal.keepsakesLoading);
  const partial =
    status === "offline" ||
    (more && (page !== "bookmarks" || matches.length < saved.size));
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
      {page === "calendar" && (
        <Calendar
          entries={entries}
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
                ? `showing ${matches.length} of ${saved.size} bookmarks.`
                : `looking through the latest ${countLabel(entries.length)}.`}{" "}
              <button
                type="button"
                className="more-pages"
                onClick={journal.loadMore}
              >
                load older entries
              </button>
            </>
          )}
        </p>
      )}
      <div className="days">
        {[...grouped].map(([day, rows]) => (
          <section className="date-group" key={day}>
            <h2 className="entry-date">
              {fullDate.format(new Date(`${day}T12:00:00`)).toLowerCase()}
            </h2>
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
