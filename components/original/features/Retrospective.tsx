"use client";

import { memo, useMemo } from "react";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { JournalNav } from "../JournalHome";
import { PageWrapper } from "../Layout";
import Sun from "../icons/Entry/Sun";
import Moon from "../icons/Entry/Moon";
import { durationText, entryHash, ritualName } from "../journey-data";
import { memories, passage, yearInReflection } from "./retrospective-data";
import "./retrospective.css";

const Excerpt = memo(function Excerpt({ entry }: { entry: JournalEntry }) {
  const date = new Date(entry.occurredAt).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: entry.timeZone,
  });
  const text = passage(entry);
  return (
    <a className="memory-excerpt" href={`#${entryHash(entry.entryId)}`}>
      <span>
        {date.toLowerCase()} · {ritualName(entry)}
      </span>
      {text ? (
        <q>{text.length > 240 ? `${text.slice(0, 237).trimEnd()}…` : text}</q>
      ) : entry.kind === "meditation" || entry.kind === "breathing" ? (
        <strong>{durationText(entry.durationSeconds ?? 0)} of stillness</strong>
      ) : (
        <strong>{entry.title || "a check-in"}</strong>
      )}
      <span className="review-link">open entry</span>
    </a>
  );
});

export interface ReviewSelection {
  cursor: number;
  year?: number;
  month?: number;
}

interface ReviewProps {
  now: Date;
  selection: ReviewSelection;
  onSelect: (selection: ReviewSelection) => void;
}

function Memories({ now, selection, onSelect }: ReviewProps) {
  const journal = useJournal();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    12,
  ).getTime();
  const { matches, others, offset } = useMemo(
    () => memories(journal.entries, new Date(today)),
    [journal.entries, today],
  );
  const { cursor } = selection;
  const extra = others.length
    ? others[(offset + cursor) % others.length]
    : undefined;

  return (
    <>
      {matches.map(({ label, entry }) => (
        <section className="memory" key={entry.entryId}>
          <h2>{label}</h2>
          <Excerpt entry={entry} />
        </section>
      ))}
      {extra && (
        <section className="memory">
          <h2>from your pages</h2>
          <div aria-live="polite">
            <Excerpt entry={extra} />
          </div>
          {others.length > 1 && (
            <button
              type="button"
              className="review-action"
              onClick={() => onSelect({ ...selection, cursor: cursor + 1 })}
            >
              another memory
            </button>
          )}
        </section>
      )}
      {!extra && !matches.length && (
        <p>
          past writing will appear here.{" "}
          <a className="review-link" href="#write">
            write a page
          </a>
        </p>
      )}
    </>
  );
}

function YearIllustration({ year }: { year: number }) {
  return (
    <svg className="year-landscape" viewBox="0 0 440 133" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path
          strokeDasharray="1 5"
          strokeLinecap="round"
          d="M95 41 Q220 -28 345 41"
        />
        <path d="M9 88 Q67 50 151 88 T325 89 Q389 62 431 86" />
        <path
          fill="var(--paper)"
          d="M1 95 Q57 108 109 90 T245 95 T362 98 T439 98 L439 120 L1 120Z"
          stroke="none"
        />
        <path d="M1 95 Q57 108 109 90 T245 95 T362 98 T439 98" />
        <path d="M54 111 Q110 87 178 105 T337 111 M202 125 Q243 132 284 123" />
        <path d="M333 64 h10 m-5 -5 v10 M389 24 h6 m-3 -3 v6 M309 42 h6 m-3 -3 v6" />
      </g>
      <g transform="translate(64 39) scale(.62)">
        <Sun />
      </g>
      <g transform="translate(355 38) scale(.62)">
        <Moon />
      </g>
      <text
        x="220"
        y="72"
        textAnchor="middle"
        fill="currentColor"
        fontSize="44"
        fontWeight="500"
      >
        {year}
      </text>
    </svg>
  );
}

function quantity(count: number, unit: string, plural = `${unit}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? unit : plural}`;
}

function Year({ now, selection, onSelect }: ReviewProps) {
  const journal = useJournal();
  const year = selection.year ?? now.getFullYear();
  const selectedMonth = selection.month;
  const data = useMemo(
    () => yearInReflection(journal.entries, year),
    [journal.entries, year],
  );
  const years = new Set(data.years);
  years.add(now.getFullYear());
  years.add(year);
  const month =
    selectedMonth !== undefined && data.months[selectedMonth].count
      ? data.months[selectedMonth]
      : data.months.findLast((m) => m.count > 0);
  return (
    <section className="year-review">
      <label className="review-select">
        year
        <select
          value={year}
          onChange={(event) => {
            onSelect({
              cursor: selection.cursor,
              year: Number(event.target.value),
            });
          }}
        >
          {[...years]
            .sort((a, b) => b - a)
            .map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
        </select>
      </label>
      <YearIllustration year={year} />
      {!data.count ? (
        <p>
          no entries here yet.{" "}
          <a className="review-link" href="#write">
            write a page
          </a>
        </p>
      ) : (
        <>
          <h2>
            {quantity(data.count, "entry", "entries")} across{" "}
            {quantity(data.days, "day")}.
          </h2>
          <p>
            {quantity(data.words, "word")} written
            {data.seconds > 0 && (
              <> · {durationText(data.seconds)} of stillness</>
            )}
          </p>
          {(data.mornings > 0 || data.evenings > 0) && (
            <p>
              {quantity(data.mornings, "morning")} of preparation ·{" "}
              {quantity(data.evenings, "evening")} of reflection
            </p>
          )}
          {data.feelings.length > 0 && (
            <p>
              feelings you named most often
              <br />
              <strong>{data.feelings.map(([name]) => name).join(" · ")}</strong>
            </p>
          )}
          <h3 className="reflections">A PAGE FROM EACH MONTH</h3>
          <div className="year-months">
            {data.months.map((m, i) => (
              <button
                key={m.name}
                type="button"
                aria-pressed={m === month}
                disabled={!m.count}
                onClick={() => onSelect({ ...selection, year, month: i })}
              >
                {m.name}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {month?.first && <Excerpt entry={month.first} />}
          </div>
        </>
      )}
    </section>
  );
}

export function Retrospective({
  page,
  onBack,
  ...review
}: ReviewProps & {
  page: "memories" | "year";
  onBack: () => void;
}) {
  const journal = useJournal();
  const annual = page === "year";
  const title = annual ? "year in reflection" : "memories";
  return (
    <PageWrapper
      hideLeft
      hideRight
      onPageDown={onBack}
      downLabel="return to journey"
      scrollLayout={{
        label: title,
        header: (
          <>
            <h1>{title}.</h1>
            <div className="divider" />
          </>
        ),
        footer: <JournalNav />,
      }}
    >
      <div className="retrospective">
        {journal.loading && !journal.entries.length ? (
          <p role="status">opening your journal…</p>
        ) : (
          <>
            {journal.more || journal.loadingMore ? (
              <p className="review-scope">
                from your latest {journal.entries.length} entries.{" "}
                <button
                  type="button"
                  className="review-link"
                  onClick={journal.loadMore}
                  disabled={journal.loadingMore}
                >
                  {journal.loadingMore
                    ? "opening older entries…"
                    : "load older entries"}
                </button>
              </p>
            ) : (
              journal.status === "offline" && (
                <p className="review-scope">
                  only entries saved on this device are available offline.
                </p>
              )
            )}
            {annual ? <Year {...review} /> : <Memories {...review} />}
            <a className="review-link" href={annual ? "#memories" : "#year"}>
              {annual ? "memories" : "year in reflection"}
            </a>
          </>
        )}
      </div>
    </PageWrapper>
  );
}
