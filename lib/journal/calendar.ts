import type { JournalEntry } from "../../convex/model";
// Advance calendar dates in the viewer's zone so a DST change does not move
// the lower boundary away from local midnight.
export function moodWindow(now: Date) {
  const next = new Date(now);
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() + 1);
  const start = new Date(next);
  start.setDate(start.getDate() - 30);
  return { from: start.getTime(), to: next.getTime() };
}

// Calendar days are 23 or 25 hours around daylight-saving changes.
export function dayWindow(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.getTime(), to: end.getTime() };
}

export function inWindow(
  entry: JournalEntry,
  kind: "daily" | "nightly",
  range: { from: number; to: number },
) {
  return (
    entry.kind === kind &&
    entry.occurredAt >= range.from &&
    entry.occurredAt < range.to
  );
}
