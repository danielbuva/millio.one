import type { JournalEntry } from "@/convex/model";
import type { MoodPoint } from "@/lib/journal/moods";
import { dayKey } from "../journey-data";

export const windowDays = 30;

export interface Day {
  key: string;
  date: Date;
  count: number;
}

export interface Insights {
  days: Day[];
  activeDays: number;
  entries: number;
  stillMinutes: number;
  words: number;
  ratings: { label: string; average: number; count: number }[];
  feelings: [string, number][];
  influences: [string, number][];
  moods: MoodPoint[];
  moodAverage: number | null;
  from: number;
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function countWords(text: string) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function top(counts: Map<string, number>, n: number) {
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n);
}

const ratingFields = [
  ["daily", "sleep", "sleep"],
  ["daily", "motivation", "motivation"],
  ["nightly", "rest", "rest"],
  ["nightly", "stress", "stress"],
  ["nightly", "productive", "productivity"],
] as const;

// Everything is computed on the device from entries the journal already has
// open, so this page adds no queries beyond the 30-day mood series.
export function summarize(
  entries: JournalEntry[],
  moods: MoodPoint[],
  now: Date,
): Insights {
  const today = startOfDay(now);
  const first = new Date(today);
  first.setDate(first.getDate() - (windowDays - 1));
  const from = first.getTime();
  const days: Day[] = [];
  for (let i = 0; i < windowDays; i++) {
    const date = new Date(first);
    date.setDate(first.getDate() + i);
    days.push({ key: dayKey(date), date, count: 0 });
  }
  const byKey = new Map(days.map((day) => [day.key, day]));
  const recent = entries.filter((e) => e.occurredAt >= from);
  let still = 0;
  let words = 0;
  const feelings = new Map<string, number>();
  const influences = new Map<string, number>();
  const sums = ratingFields.map(() => ({ sum: 0, count: 0 }));

  for (const entry of recent) {
    const day = byKey.get(dayKey(entry.occurredAt));
    if (day) day.count++;
    if (entry.kind === "breathing" || entry.kind === "meditation")
      still += entry.durationSeconds ?? 0;
    words += countWords(entry.body);
    for (const answer of entry.answers) words += countWords(answer.response);
    const detail = entry.reflection;
    for (const name of detail?.description ?? [])
      feelings.set(name, (feelings.get(name) ?? 0) + 1);
    for (const name of detail?.origin ?? [])
      influences.set(name, (influences.get(name) ?? 0) + 1);
    ratingFields.forEach(([kind, field], i) => {
      const value = detail?.[field];
      if (entry.kind === kind && typeof value === "number") {
        sums[i].sum += value + 1;
        sums[i].count++;
      }
    });
  }

  const inWindow = moods.filter((p) => p.occurredAt >= from);
  return {
    days,
    activeDays: days.filter((d) => d.count > 0).length,
    entries: recent.length,
    stillMinutes: Math.round(still / 60),
    words,
    ratings: ratingFields.flatMap(([, , label], i) =>
      sums[i].count
        ? [
            {
              label,
              average: sums[i].sum / sums[i].count,
              count: sums[i].count,
            },
          ]
        : [],
    ),
    feelings: top(feelings, 5),
    influences: top(influences, 5),
    moods: inWindow,
    moodAverage: inWindow.length
      ? inWindow.reduce((sum, p) => sum + p.mood, 0) / inWindow.length
      : null,
    from,
  };
}
