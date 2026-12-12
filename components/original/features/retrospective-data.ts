import type { JournalEntry } from "@/convex/model";
import { dayOf, calendarKey } from "./archive-data";
import { countWords, top } from "./insights-data";

// A March 31 memory lands on the last day of February. The same rule
// preserves an anniversary across a leap year.
function monthsAgo(now: Date, months: number) {
  const date = new Date(now.getFullYear(), now.getMonth() - months, 1, 12);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(last, now.getDate()));
  return date;
}

export function passage(entry: JournalEntry) {
  return (
    entry.body.trim() ||
    entry.answers.find((answer) => answer.response.trim())?.response.trim() ||
    ""
  );
}

export function memories(entries: JournalEntry[], now: Date) {
  const week = new Date(now);
  week.setDate(week.getDate() - 7);
  const dates = new Map([
    [calendarKey(week), "a week ago"],
    [calendarKey(monthsAgo(now, 1)), "a month ago"],
    [calendarKey(monthsAgo(now, 12)), "a year ago"],
  ]);
  const today = calendarKey(now);
  const matches: { entry: JournalEntry; label: string }[] = [];
  const others: JournalEntry[] = [];
  for (const entry of entries) {
    const day = dayOf(entry);
    if (day >= today || !passage(entry)) continue;
    const label = dates.get(day);
    if (label) matches.push({ entry, label });
    else others.push(entry);
  }
  // Rotate the extra page once a day, without randomizing on every render.
  const ordinal =
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  const start = others.length ? ordinal % others.length : 0;
  return {
    matches,
    others: [...others.slice(start), ...others.slice(0, start)],
  };
}

export function yearInReflection(entries: JournalEntry[], year: number) {
  const months = Array.from({ length: 12 }, (_, index) => ({
    name: new Date(year, index, 1)
      .toLocaleString("en-US", { month: "long" })
      .toLowerCase(),
    count: 0,
    first: undefined as JournalEntry | undefined,
  }));
  const days = new Set<string>();
  const feelings = new Map<string, number>();
  let words = 0;
  let seconds = 0;
  let count = 0;
  let mornings = 0;
  let evenings = 0;
  for (const entry of entries) {
    const date = dayOf(entry);
    if (Number(date.slice(0, 4)) !== year) continue;
    const month = months[Number(date.slice(5, 7)) - 1];
    month.count++;
    if (
      !month.first ||
      (passage(entry) &&
        (!passage(month.first) || entry.occurredAt < month.first.occurredAt))
    ) {
      month.first = entry;
    }
    days.add(date);
    count++;
    if (entry.kind === "daily") mornings++;
    if (entry.kind === "nightly") evenings++;
    if (entry.kind === "breathing" || entry.kind === "meditation")
      seconds += entry.durationSeconds ?? 0;
    words += countWords(entry.body);
    for (const answer of entry.answers) words += countWords(answer.response);
    for (const feeling of entry.reflection?.description ?? [])
      feelings.set(feeling, (feelings.get(feeling) ?? 0) + 1);
  }
  return {
    months,
    days: days.size,
    words,
    seconds,
    count,
    mornings,
    evenings,
    feelings: top(feelings, 3),
  };
}
