"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useJournal } from "@/hooks/journal/context";
import { PageWrapper } from "../Layout";
import { JournalNav } from "../JournalHome";
import { summarize, windowDays } from "./insights-data";
import "./features.css";
import "./retrospective.css";

const moodNames = ["terrible", "bad", "neutral", "good", "excellent"];
const weekdays = ["m", "t", "w", "t", "f", "s", "s"];
const maxPages = 6;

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

const MoodLine = memo(function MoodLine({
  points,
  labels,
  from,
  to,
}: {
  points: { entryId: string; occurredAt: number; mood: number }[];
  labels: string[];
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
      {points.map((p, i) => (
        <circle
          key={p.entryId}
          className="insight-dot"
          cx={x(p.occurredAt)}
          cy={y(p.mood)}
          r={4}
        >
          <title>{labels[i]}</title>
        </circle>
      ))}
    </svg>
  );
});

function MoodContext({
  comparisons,
}: Pick<ReturnType<typeof summarize>, "comparisons">) {
  const [selected, setSelected] = useState("");
  const current =
    comparisons.find((item) => item.name === selected) ?? comparisons[0];
  const unit = current?.kind === "rating" ? "days" : "check-ins";
  return (
    <section aria-labelledby="mood-in-context">
      <h2 className="reflections" id="mood-in-context">
        MOOD IN CONTEXT
      </h2>
      {current ? (
        <>
          <label className="review-select">
            compare mood by
            <select
              value={current.name}
              onChange={(event) => setSelected(event.target.value)}
            >
              {comparisons.map(({ name }) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <dl className="mood-comparison" aria-live="polite">
            {current.groups.map(({ label, count, average }) => (
              <div key={label}>
                <dt>
                  {label}{" "}
                  <span>
                    · {count} {unit}
                  </span>
                </dt>
                <dd>
                  <Pips value={average} /> {average.toFixed(1)}/5
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="insight-lead">
          check in on days you reflect. comparisons appear when each group has
          at least two observations.
        </p>
      )}
      <details className="review-method">
        <summary>how comparisons work</summary>
        <p>
          for sleep and other ratings, we average mood check-ins on each day you
          also recorded that rating. for topics, we compare check-ins that
          include the topic with those that name only other topics.
        </p>
        <p>
          each group needs at least two days or two check-ins in the last 30
          days. these averages can’t tell you what caused a feeling.
        </p>
      </details>
    </section>
  );
}

export function Insights({ onDown, now }: { onDown: () => void; now: Date }) {
  const journal = useJournal();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const data = useMemo(
    () => summarize(journal.entries, journal.moods, new Date(today)),
    [journal.entries, journal.moods, today],
  );
  // The clock advances the chart endpoint without changing the calendar or
  // its accessible labels. Reuse one formatter for all displayed dates.
  const labels = useMemo(() => {
    const dates = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    return {
      days: data.days.map((day) => dates.format(day.date).toLowerCase()),
      moods: data.moods.map(
        (point) =>
          `${dates.format(point.occurredAt).toLowerCase()}: ${moodNames[point.mood - 1]}`,
      ),
    };
  }, [data]);
  // The journey loads entries a page at a time. Open enough pages to cover
  // the window, with a ceiling so a very busy month stays light.
  const pages = useRef({ count: 0, requestedThrough: "" });
  const oldest = journal.entries.at(-1)?.occurredAt;
  useEffect(() => {
    // A subscription refresh or Strict Mode replay may run this effect
    // again before the reader's previous page request has landed.
    const boundary = `${journal.entries.length}/${oldest}`;
    if (
      journal.more &&
      !journal.loadingMore &&
      !journal.loading &&
      oldest !== undefined &&
      oldest >= data.from &&
      pages.current.count < maxPages &&
      pages.current.requestedThrough !== boundary
    ) {
      pages.current.count++;
      pages.current.requestedThrough = boundary;
      journal.loadMore();
    }
  }, [
    journal.entries.length,
    journal.more,
    journal.loadingMore,
    journal.loading,
    journal.loadMore,
    oldest,
    data.from,
  ]);

  // Totals are complete once the oldest open entry predates the window, or
  // there is nothing older. Otherwise say plainly what they cover.
  // Offline, only the recent entries cached on this device are open and no
  // further page can be fetched, so treat that cache the same way.
  const offline = journal.mode === "private" && journal.status === "offline";
  const partial =
    (journal.more || journal.loadingMore || offline) &&
    oldest !== undefined &&
    oldest >= data.from;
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
      downLabel="return to mood"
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
        footer: <JournalNav />,
      }}
    >
      {loading ? (
        <p role="status">opening your journal…</p>
      ) : (
        <div className="insights">
          {partial && (
            <p className="insight-lead" role="note">
              from your latest {journal.entries.length} entries.{" "}
              {(journal.more || journal.loadingMore) && (
                <button
                  type="button"
                  className="original-plain-button insight-more"
                  onClick={journal.loadMore}
                  disabled={journal.loadingMore}
                >
                  {journal.loadingMore
                    ? "opening older entries…"
                    : "open older entries"}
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
              {data.days.map((day, i) => {
                const label = `${labels.days[i]}: ${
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
                    labels={labels.moods}
                    from={data.from}
                    to={now.getTime()}
                  />
                  <span className="insight-axis">terrible</span>
                </div>
                <ul className="millio-sr-only">
                  {data.moods.map((p, i) => (
                    <li key={p.entryId}>{labels.moods[i]}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="insight-lead">
                {journal.moodsLoading
                  ? "opening your mood history…"
                  : offline
                    ? "no mood check-ins available offline."
                    : "no mood check-ins yet."}{" "}
                <a href="#mood/check-in">check in</a>
              </p>
            )}
          </section>

          <MoodContext comparisons={data.comparisons} />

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
                  <p className="insight-lead">topics you chose most often</p>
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
            <br />
            <a className="review-link" href="#year">
              year in reflection
            </a>
          </p>
        </div>
      )}
    </PageWrapper>
  );
}
