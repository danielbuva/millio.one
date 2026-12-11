"use client";

import { useEffect, useMemo, useRef } from "react";
import { useJournal } from "@/hooks/journal/context";
import { PageWrapper } from "../Layout";
import { FeatureNav } from "./FeatureNav";
import { summarize, windowDays } from "./insights-data";
import "./features.css";

const moodNames = ["terrible", "bad", "neutral", "good", "excellent"];
const weekdays = ["m", "t", "w", "t", "f", "s", "s"];
const maxPages = 6;

function dayLabel(date: Date) {
  return date
    .toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
    .toLowerCase();
}

function Pips({ value }: { value: number }) {
  return (
    <span className="insight-pips" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          className={
            value >= step - 0.25 ? "insight-pip insight-pip-on" : "insight-pip"
          }
        />
      ))}
    </span>
  );
}

function MoodLine({
  points,
  from,
  to,
}: {
  points: { entryId: string; occurredAt: number; mood: number }[];
  from: number;
  to: number;
}) {
  const width = 300;
  const height = 110;
  const left = 8;
  const right = width - 8;
  const top = 10;
  const bottom = height - 10;
  const x = (t: number) =>
    left + ((t - from) / Math.max(1, to - from)) * (right - left);
  const y = (mood: number) => bottom - ((mood - 1) / 4) * (bottom - top);
  const path = points
    .map((p, i) => `${i ? "L" : "M"}${x(p.occurredAt)},${y(p.mood)}`)
    .join(" ");
  return (
    <svg
      className="insight-mood"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`mood over the last ${windowDays} days`}
    >
      {[1, 3, 5].map((level) => (
        <line
          key={level}
          className="insight-grid"
          x1={left}
          x2={right}
          y1={y(level)}
          y2={y(level)}
        />
      ))}
      {points.length > 1 && <path className="insight-line" d={path} />}
      {points.map((p) => (
        <circle
          key={p.entryId}
          className="insight-dot"
          cx={x(p.occurredAt)}
          cy={y(p.mood)}
          r={4}
        >
          <title>
            {dayLabel(new Date(p.occurredAt))}: {moodNames[p.mood - 1]}
          </title>
        </circle>
      ))}
    </svg>
  );
}

export function Insights({
  onUp,
  onDown,
  now,
}: {
  onUp: () => void;
  onDown: () => void;
  now: Date;
}) {
  const journal = useJournal();
  const data = useMemo(
    () => summarize(journal.entries, journal.moods, now),
    [journal.entries, journal.moods, now],
  );
  // The journey loads entries a page at a time. Open enough pages to cover
  // the window, with a ceiling so a very busy month stays light.
  const pages = useRef(0);
  const oldest = journal.entries.at(-1)?.occurredAt;
  useEffect(() => {
    if (
      journal.more &&
      !journal.loading &&
      oldest !== undefined &&
      oldest >= data.from &&
      pages.current < maxPages
    ) {
      pages.current++;
      journal.loadMore();
    }
  }, [journal.more, journal.loading, journal.loadMore, oldest, data.from]);

  // Totals are complete once the oldest open entry predates the window, or
  // there is nothing older. Otherwise say plainly what they cover.
  // Offline, only the recent entries cached on this device are open and no
  // further page can be fetched, so treat that cache the same way.
  const offline = journal.mode === "private" && journal.status === "offline";
  const partial =
    (journal.more || offline) && oldest !== undefined && oldest >= data.from;
  const lead = (data.days[0].date.getDay() + 6) % 7;
  const loading = journal.loading && journal.entries.length === 0;
  const moodLabel =
    data.moodAverage === null
      ? null
      : moodNames[Math.min(4, Math.round(data.moodAverage) - 1)];

  return (
    <PageWrapper
      hideLeft
      hideRight
      onPageUp={onUp}
      onPageDown={onDown}
      scrollLayout={{
        label: "insights",
        header: (
          <>
            <h1>insights.</h1>
            <p className="home-date">your last {windowDays} days</p>
            <div className="divider" />
          </>
        ),
        footer: <FeatureNav page="insights" />,
      }}
    >
      {loading ? (
        <p role="status">opening your journal…</p>
      ) : (
        <div className="insights">
          {partial && (
            <p className="insight-lead" role="note">
              from your latest {journal.entries.length} entries.{" "}
              {journal.more && (
                <button
                  type="button"
                  className="original-plain-button insight-more"
                  onClick={journal.loadMore}
                >
                  open older entries
                </button>
              )}
            </p>
          )}
          <dl className="insight-stats">
            <div>
              <dt>days you showed up</dt>
              <dd>
                {data.activeDays}
                <span>/{windowDays}</span>
              </dd>
            </div>
            <div>
              <dt>entries</dt>
              <dd>{data.entries}</dd>
            </div>
            <div>
              <dt>minutes of stillness</dt>
              <dd>{data.stillMinutes}</dd>
            </div>
          </dl>

          <section aria-labelledby="insight-days">
            <h2 id="insight-days" className="reflections">
              SHOWING UP
            </h2>
            <div className="insight-calendar">
              {weekdays.map((d, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed weekday header
                <span className="insight-weekday" aria-hidden="true" key={i}>
                  {d}
                </span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed spacers
                <span key={`lead-${i}`} aria-hidden="true" />
              ))}
              {data.days.map((day) => {
                const label = `${dayLabel(day.date)}: ${
                  day.count
                    ? `${day.count} ${day.count === 1 ? "entry" : "entries"}`
                    : "no entries"
                }`;
                return (
                  <span
                    key={day.key}
                    className={`insight-day${day.count ? " insight-day-on" : ""}${day.count > 2 ? " insight-day-full" : ""}`}
                    title={label}
                    role="img"
                    aria-label={label}
                  />
                );
              })}
            </div>
          </section>

          <section aria-labelledby="insight-mood">
            <h2 id="insight-mood" className="reflections">
              MOOD
            </h2>
            {data.moods.length ? (
              <>
                <p className="insight-lead">
                  mostly {moodLabel}, {data.moodAverage?.toFixed(1)} on average
                  across {journal.moodsTruncated ? "your latest " : ""}
                  {data.moods.length} check-in
                  {data.moods.length === 1 ? "" : "s"}.
                </p>
                <div className="insight-mood-frame">
                  <span className="insight-axis insight-axis-top">
                    excellent
                  </span>
                  <MoodLine
                    points={data.moods}
                    from={data.from}
                    to={now.getTime()}
                  />
                  <span className="insight-axis">terrible</span>
                </div>
                <ul className="millio-sr-only">
                  {data.moods.map((p) => (
                    <li key={p.entryId}>
                      {dayLabel(new Date(p.occurredAt))}:{" "}
                      {moodNames[p.mood - 1]}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="insight-lead">
                {journal.moodsLoading
                  ? "opening your mood history…"
                  : "no mood check-ins yet."}{" "}
                <a href="#mood/check-in">check in</a>
              </p>
            )}
          </section>

          {data.ratings.length > 0 && (
            <section aria-labelledby="insight-ratings">
              <h2 id="insight-ratings" className="reflections">
                MORNINGS &amp; EVENINGS
              </h2>
              <dl className="insight-ratings">
                {data.ratings.map((r) => (
                  <div key={r.label}>
                    <dt>{r.label}</dt>
                    <dd>
                      <Pips value={r.average} />
                      <span>{r.average.toFixed(1)}/5</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {(data.feelings.length > 0 || data.influences.length > 0) && (
            <section aria-labelledby="insight-themes">
              <h2 id="insight-themes" className="reflections">
                WHAT SHAPED YOUR DAYS
              </h2>
              {data.feelings.length > 0 && (
                <>
                  <p className="insight-lead">you often felt</p>
                  <div className="tags insight-tags">
                    {data.feelings.map(([name, count]) => (
                      <div className="tag" key={name}>
                        {name} · {count}
                      </div>
                    ))}
                  </div>
                </>
              )}
              {data.influences.length > 0 && (
                <>
                  <p className="insight-lead">most often because of</p>
                  <div className="tags insight-tags">
                    {data.influences.map(([name, count]) => (
                      <div className="tag" key={name}>
                        {name} · {count}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          <p className="insight-words">
            {data.words.toLocaleString("en-US")} word
            {data.words === 1 ? "" : "s"} written in the last {windowDays} days.
          </p>
        </div>
      )}
    </PageWrapper>
  );
}
