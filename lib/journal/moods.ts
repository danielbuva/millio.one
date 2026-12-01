import type { JournalEntry } from "@/convex/model";
import type { PendingWrite } from "./queue";

export interface MoodPoint {
  entryId: string;
  timeZone: string;
  occurredAt: number;
  mood: number;
}
type Range = { from: number; to: number };

function point(entry: JournalEntry, range: Range): MoodPoint[] {
  if (
    entry.mood === undefined ||
    entry.occurredAt < range.from ||
    entry.occurredAt >= range.to
  )
    return [];
  const { entryId, timeZone, occurredAt, mood } = entry;
  return [{ entryId, timeZone, occurredAt, mood }];
}

export function moodHistory(
  series: MoodPoint[] | undefined,
  cached: JournalEntry[],
  queue: PendingWrite[],
  range: Range,
) {
  const base = series ?? cached.flatMap((entry) => point(entry, range));
  const points = new Map(base.map((p) => [p.entryId, p]));
  for (const { request, mine, conflict } of queue) {
    if (conflict !== undefined) continue;
    points.delete(request.entryId);
    if (request.change.type === "put")
      for (const p of point(mine, range)) points.set(p.entryId, p);
  }
  return [...points.values()].sort((a, b) => a.occurredAt - b.occurredAt);
}
