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
  comparisons: MoodComparison[];
  from: number;
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function countWords(text: string) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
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

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function compareMoods(entries: JournalEntry[]): MoodComparison[] {
  const comparisons: MoodComparison[] = [];
  function compare(
    name: string,
    kind: MoodComparison["kind"],
    groups: [string, number[]][],
  ) {
    if (groups.some(([, scores]) => scores.length < 2)) return;
    comparisons.push({
      name,
      kind,
      groups: groups.map(([label, scores]) => ({
        label,
        count: scores.length,
        average: mean(scores),
      })),
    });
  }

  // Each day contributes once to a rating comparison, even if the writer
  // checked in several times. Never substitute an unpaired day or a zero.
  const days = new Map<string, number[]>();
  const tagged: { topics: string[]; score: number }[] = [];
  const topics = new Set<string>();
  for (const entry of entries) {
    if (entry.kind !== "mood" || entry.mood === undefined) continue;
    const key = dayKey(entry.occurredAt, entry.timeZone);
    const scores = days.get(key) ?? [];
    scores.push(entry.mood);
    days.set(key, scores);
    if (entry.reflection?.origin.length) {
      tagged.push({ topics: entry.reflection.origin, score: entry.mood });
      for (const topic of entry.reflection.origin) topics.add(topic);
    }
  }
  for (const [kind, field, name] of ratingFields) {
    const high: number[] = [];
    const low: number[] = [];
    const seen = new Set<string>();
    for (const entry of entries) {
      const value = entry.reflection?.[field];
      if (entry.kind !== kind || value === undefined) continue;
      const key = dayKey(entry.occurredAt, entry.timeZone);
      const scores = days.get(key);
      if (!scores || seen.has(key)) continue;
      seen.add(key);
      (value >= 3 ? high : low).push(mean(scores));
    }
    compare(name, "rating", [
      ["rated 4–5", high],
      ["rated 1–3", low],
    ]);
  }
  for (const name of [...topics].sort()) {
    const withTopic: number[] = [];
    const without: number[] = [];
    for (const entry of tagged) {
      (entry.topics.includes(name) ? withTopic : without).push(entry.score);
    }
    compare(name, "topic", [
      ["selected", withTopic],
      ["other topics", without],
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
    comparisons: compareMoods(recent),
    moods: inWindow,
    moodAverage: inWindow.length
      ? inWindow.reduce((sum, p) => sum + p.mood, 0) / inWindow.length
      : null,
    from,
  };
}
