"use client";

import { memo, useMemo } from "react";
import type { JournalEntry } from "@/convex/model";
import type { Journal } from "@/hooks/journal/context";
import Moon from "./icons/Entry/Moon";
import Sun from "./icons/Entry/Sun";
import Pen from "./icons/Entry/Pen";
import Timer from "./icons/Entry/Timer";
import Windmill from "./icons/Entry/Windmill";
import Feeling0 from "./icons/Moods/Feeling0";
import Feeling1 from "./icons/Moods/Feeling1";
import Feeling2 from "./icons/Moods/Feeling2";
import Feeling3 from "./icons/Moods/Feeling3";
import Feeling4 from "./icons/Moods/Feeling4";
import { JournalNav } from "./JournalHome";
import { PageWrapper } from "./Layout";
import {
  breathCount,
  groupByDay,
  journeyDates,
  durationText,
  entryHash,
  entryTags,
  ritualName,
  timeText,
} from "./journey-data";
import "@/styles/original/journey.css";
import "@/styles/original/entry.css";
import "./features/archive.css";

const faces = [Feeling0, Feeling1, Feeling2, Feeling3, Feeling4];

function EntryIcon({ entry }: { entry: JournalEntry }) {
  switch (entry.kind) {
    case "daily":
      return <Sun />;
    case "nightly":
      return <Moon />;
    case "breathing":
      return <Windmill />;
    case "meditation":
      return <Timer />;
    case "note":
      return <Pen />;
    case "mood": {
      const Face = faces[(entry.mood ?? 3) - 1] ?? Feeling2;
      return <Face sm />;
    }
  }
}

export const Entry = memo(function Entry({ entry }: { entry: JournalEntry }) {
  const isBreathing = entry.kind === "breathing";
  const isMood = entry.kind === "mood";
  const isStill = entry.kind === "meditation";
  const feeling = entry.reflection?.description[0];
  const type = isBreathing
    ? "breathing"
    : isMood
      ? "mood check-in"
      : isStill
        ? "meditation"
        : entry.kind === "note"
          ? "journal"
          : "reflection";
  const subtitle =
    isBreathing || isStill || entry.kind === "note"
      ? ""
      : isMood
        ? feeling
          ? `you felt ${feeling}`
          : ""
        : ritualName(entry);
  const breaths = isBreathing ? breathCount(entry) : 0;
  const description = isBreathing
    ? `${breaths} ${breaths === 1 ? "breath" : "breaths"} in ${durationText(entry.durationSeconds ?? 0)}`
    : isStill
      ? `you sat for ${durationText(entry.durationSeconds ?? 0)}`
      : entry.answers[0]?.response || entry.body;

  return (
    <a href={`#${entryHash(entry.entryId)}`} className="entry">
      <div className="entry-header">
        <div className="entry-header-left">
          <div className="entry-icon">
            <EntryIcon entry={entry} />
          </div>
          <p className="entry-header-text">
            {type}
            {subtitle && (
              <>
                <br />
                <span>{subtitle}</span>
              </>
            )}
          </p>
        </div>
        <span>{timeText(entry)}</span>
      </div>
      {entry.kind === "nightly" && (
        <p className="entry-prompt-one">today’s summary.</p>
      )}
      {isMood && entry.answers[0]?.prompt && (
        <p className="entry-prompt-one">{entry.answers[0].prompt}</p>
      )}
      {!entry.reflection && entry.title && (
        <p className="entry-prompt-one">{entry.title}</p>
      )}
      {description && <p className="entry-prompt-one-ans">{description}</p>}
      <div className="tags">
        {entryTags(entry).map((tag) => (
          <div className="tag" key={tag}>
            {tag}
          </div>
        ))}
      </div>
    </a>
  );
});

export function Journey({
  journal,
  go,
  now,
}: {
  journal: Journal;
  go: (page: string) => void;
  now: Date;
}) {
  const days = useMemo(() => groupByDay(journal.entries), [journal.entries]);
  const dateFor = journeyDates(now);

  return (
    <PageWrapper
      onPageLeft={() => go("mood")}
      onPageRight={() => go("home")}
      onPageUp={() => go("calendar")}
      hideVerticalArrows
      scrollLayout={{
        label: "journal entries",
        header: (
          <>
            <h1>journey.</h1>
            <p className="write-your-first">
              <a
                className="journey-calendar"
                href="#calendar"
                aria-label="calendar"
                title="calendar"
              >
                : )
              </a>
            </p>
            <div className="divider" />
          </>
        ),
        footer: <JournalNav page="journey" />,
      }}
    >
      <nav className="journey-tools" aria-label="explore your journey">
        <span>
          <a href="#search">search</a>
          <a href="#bookmarks">bookmarks</a>
          <a href="#memories">memories</a>
        </span>
        <span>
          <a href="#letters">letters</a>
          <a href="#year">year in reflection</a>
        </span>
      </nav>
      {journal.drafts.length > 0 && (
        <details className="recover-drafts">
          <summary>unfinished pages</summary>
          {journal.drafts.map((entry) => (
            <a
              key={entry.entryId}
              href={`#edit/${encodeURIComponent(entry.entryId)}`}
            >
              {ritualName(entry)} · {timeText(entry)}
            </a>
          ))}
        </details>
      )}
      {days.size > 0 ? (
        <div className="days">
          {[...days].map(([key, entries]) => {
            const date = dateFor(key, entries[0]);
            return (
              <section className="date-group" key={key}>
                <h2 className="entry-date">
                  {date.relative}, <span>{date.date}</span>
                </h2>
                <div className="entries">
                  {entries.map((entry) => (
                    <Entry entry={entry} key={entry.entryId} />
                  ))}
                </div>
              </section>
            );
          })}
          {(journal.more || journal.loadingMore) && (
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
          )}
        </div>
      ) : journal.loading ? (
        <div className="days" role="status">
          opening your journey…
        </div>
      ) : (
        <>
          <h2>begin your journey.</h2>
          <p className="write-your-first">write your first entry</p>
          <div className="divider" />
          <div className="first-check-ins">
            <a className="auth-link call" href="#morning/check-in">
              morning+
            </a>
            <a className="auth-link call" href="#evening/check-in">
              evening+
            </a>
            <a className="auth-link call" href="#mood/check-in">
              mood+
            </a>
            <a className="auth-link call" href="#breathe">
              breathe+
            </a>
            <a className="auth-link call" href="#write">
              write+
            </a>
          </div>
        </>
      )}
    </PageWrapper>
  );
}
