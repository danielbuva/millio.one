import type { JournalEntry } from "@/convex/model";
import type { MoodPoint } from "@/lib/journal/moods";
import { calendarKey, dayOf } from "../journey-data";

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
  comparisons: MoodComparison[];
  from: number;
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function countWords(text: string) {
  // Count runs directly instead of allocating an array of words.
  const word = /\S+/g;
  let count = 0;
  while (word.test(text)) count++;
  return count;
}

export function entryWords(entry: JournalEntry) {
  let words = countWords(entry.body);
  for (const answer of entry.answers) words += countWords(answer.response);
  return words;
}

export function top(counts: Map<string, number>, n: number) {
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

interface MoodComparison {
  name: string;
  kind: "rating" | "topic";
  groups: { label: string; count: number; average: number }[];
}

type Total = { sum: number; count: number };

function add(total: Total, value: number) {
  total.sum += value;
  total.count++;
}

function compareMoods(entries: JournalEntry[]): MoodComparison[] {
  const comparisons: MoodComparison[] = [];
  function compare(
    name: string,
    kind: MoodComparison["kind"],
    groups: [string, Total][],
  ) {
    if (groups.some(([, total]) => total.count < 2)) return;
    comparisons.push({
      name,
      kind,
      groups: groups.map(([label, { sum, count }]) => ({
        label,
        count,
        average: sum / count,
      })),
    });
  }

  // Each day contributes once to a rating comparison. Match on the dates
  // recorded by the writer, even when they differ from the viewer's date.
  const days = new Map<string, Total>();
  const tagged = { sum: 0, count: 0 };
  const topics = new Map<string, Total>();
  for (const entry of entries) {
    if (entry.kind !== "mood" || entry.mood === undefined) continue;
    const key = dayOf(entry);
    const day = days.get(key) ?? { sum: 0, count: 0 };
    add(day, entry.mood);
    days.set(key, day);
    const names = entry.reflection?.origin;
    if (!names?.length) continue;
    add(tagged, entry.mood);
    for (const name of new Set(names)) {
      const total = topics.get(name) ?? { sum: 0, count: 0 };
      add(total, entry.mood);
      topics.set(name, total);
    }
  }
  if (days.size >= 4) {
    const pairs = ratingFields.map(() => ({
      seen: new Set<string>(),
      high: { sum: 0, count: 0 },
      low: { sum: 0, count: 0 },
    }));
    for (const entry of entries) {
      if (entry.kind !== "daily" && entry.kind !== "nightly") continue;
      const key = dayOf(entry);
      const day = days.get(key);
      if (!day) continue;
      ratingFields.forEach(([kind, field], i) => {
        const value = entry.reflection?.[field];
        if (entry.kind !== kind || value === undefined) return;
        const { seen, high, low } = pairs[i];
        if (seen.has(key)) return;
        seen.add(key);
        add(value >= 3 ? high : low, day.sum / day.count);
      });
    }
    ratingFields.forEach(([, , name], i) => {
      compare(name, "rating", [
        ["rated 4–5", pairs[i].high],
        ["rated 1–3", pairs[i].low],
      ]);
    });
  }
  // A multi-topic check-in contributes once to each selected group. The
  // complement follows from the total, without rescanning for every topic.
  for (const name of [...topics.keys()].sort()) {
    const total = topics.get(name);
    if (!total) continue;
    compare(name, "topic", [
      ["selected", total],
      [
        "other topics",
        { count: tagged.count - total.count, sum: tagged.sum - total.sum },
      ],
    ]);
  }
  return comparisons;
}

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
    days.push({ key: calendarKey(date), date, count: 0 });
  }
  const byKey = new Map(days.map((day) => [day.key, day]));
  const recent = entries.filter((e) => e.occurredAt >= from);
  let still = 0;
  let words = 0;
  const feelings = new Map<string, number>();
  const influences = new Map<string, number>();
  const sums = ratingFields.map(() => ({ sum: 0, count: 0 }));

  for (const entry of recent) {
    const day = byKey.get(calendarKey(new Date(entry.occurredAt)));
    if (day) day.count++;
    if (entry.kind === "breathing" || entry.kind === "meditation")
      still += entry.durationSeconds ?? 0;
    words += entryWords(entry);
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
    comparisons: compareMoods(recent),
    moods: inWindow,
    moodAverage: inWindow.length
      ? inWindow.reduce((sum, p) => sum + p.mood, 0) / inWindow.length
      : null,
    from,
  };
}
