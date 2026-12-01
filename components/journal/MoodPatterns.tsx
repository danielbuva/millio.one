import { useEffect } from "react";
import type { Journal } from "@/hooks/journal/provider";
import { Glyph, MoodFace } from "./Illustration";
import { moodNames } from "./presentation";

export function MoodPatterns({
  journal,
  start,
}: {
  journal: Journal;
  start: () => void;
}) {
  const setVisible = journal.setMoodsVisible;
  useEffect(() => {
    setVisible(true);
    return () => setVisible(false);
  }, [setVisible]);
  const counts = moodNames.map(
    (_, i) => journal.moods.filter((point) => point.mood === i + 1).length,
  );
  const count = counts.reduce((a, b) => a + b, 0);
  const high = Math.max(1, ...counts);
  return (
    <>
      <header className="j-heading">
        <p className="j-kicker">Last 30 days</p>
        <h1 tabIndex={-1}>Mood patterns.</h1>
      </header>
      {journal.moodsLoading ? (
        <p role="status">Gathering check-ins…</p>
      ) : (
        <section className="j-patterns">
          <h2>
            {count ? "How you’ve been feeling." : "A place for your check-ins."}
          </h2>
          <p>
            {count
              ? `${count} mood ${count === 1 ? "check-in" : "check-ins"} in this view.`
              : "Log a mood to see your first point here."}{" "}
            {journal.moodsTruncated &&
              "Showing the most recent check-ins within the display limit."}
          </p>
          <ol className="j-distribution">
            {moodNames.map((name, index) => (
              <li key={name}>
                <MoodFace score={index + 1} size={27} />
                <span>{name}</span>
                <div aria-hidden="true">
                  <i style={{ width: `${(100 * counts[index]) / high}%` }} />
                </div>
                <strong>{counts[index]}</strong>
              </li>
            ))}
          </ol>
          <button type="button" className="j-primary" onClick={start}>
            Log a mood <Glyph name="arrow" size={16} />
          </button>
        </section>
      )}
      {count > 0 && (
        <section className="j-section">
          <div className="j-section-title">
            <h2>Recent check-ins</h2>
          </div>
          <ol className="j-mood-history">
            {[...journal.moods]
              .sort((a, b) => b.occurredAt - a.occurredAt)
              .slice(0, 10)
              .map((p) => (
                <li key={p.entryId}>
                  <a href={`#entry/${p.entryId}`}>
                    <time dateTime={new Date(p.occurredAt).toISOString()}>
                      {new Intl.DateTimeFormat("en-US", {
                        timeZone: p.timeZone,
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      }).format(p.occurredAt)}
                    </time>
                    <span>
                      <MoodFace score={p.mood} size={21} />
                      {moodNames[p.mood - 1]}
                    </span>
                  </a>
                </li>
              ))}
          </ol>
        </section>
      )}
    </>
  );
}
