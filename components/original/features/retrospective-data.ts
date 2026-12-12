import type { JournalEntry } from "@/convex/model";
import { dayOf, calendarKey } from "../journey-data";
import { entryWords, top } from "./insights-data";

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

const dayMs = 86_400_000;

function ordinal(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs;
}

export function memories(entries: JournalEntry[], now: Date) {
  const week = new Date(now);
  week.setDate(week.getDate() - 7);
  const dates = new Map<string, string>();
  const candidates = new Set<number>();
  // UTC and the written date can differ by one calendar day. Only those
  // three-day windows and the current date need a full time-zone conversion.
  function add(date: Date, label: string) {
    dates.set(calendarKey(date), label);
    const day = ordinal(date);
    candidates
      .add(day - 1)
      .add(day)
      .add(day + 1);
  }
  add(week, "a week ago");
  add(monthsAgo(now, 1), "a month ago");
  add(monthsAgo(now, 12), "a year ago");
  const today = calendarKey(now);
  const current = ordinal(now);
  const matches: { entry: JournalEntry; label: string }[] = [];
  const others: JournalEntry[] = [];
  for (const entry of entries) {
    if (!passage(entry)) continue;
    const utcDay = Math.floor(entry.occurredAt / dayMs);
    if (utcDay >= current - 1 && dayOf(entry) >= today) continue;
    const label = candidates.has(utcDay) ? dates.get(dayOf(entry)) : undefined;
    if (label) matches.push({ entry, label });
    else others.push(entry);
  }
  // Offset the cursor once a day instead of copying the entire list to rotate it.
  return { matches, others, offset: current };
}

const monthNames = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

export function yearInReflection(entries: JournalEntry[], year: number) {
  const months = monthNames.map((name) => ({
    name,
    count: 0,
    first: undefined as JournalEntry | undefined,
  }));
  const years = new Set<number>();
  const utc = new Date(0);
  const days = new Set<string>();
  const feelings = new Map<string, number>();
  let words = 0;
  let seconds = 0;
  let count = 0;
  let mornings = 0;
  let evenings = 0;
  for (const entry of entries) {
    // Collect options during the same pass. Away from the New Year
    // boundary, dates outside this year need no formatter or day string.
    utc.setTime(entry.occurredAt);
    const utcYear = utc.getUTCFullYear();
    if (
      utcYear !== year &&
      !(utc.getUTCMonth() === 0 && utc.getUTCDate() === 1) &&
      !(utc.getUTCMonth() === 11 && utc.getUTCDate() === 31)
    ) {
      years.add(utcYear);
      continue;
    }
    const date = dayOf(entry);
    const writtenYear = Number(date.slice(0, 4));
    years.add(writtenYear);
    if (writtenYear !== year) continue;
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
    words += entryWords(entry);
    for (const feeling of entry.reflection?.description ?? [])
      feelings.set(feeling, (feelings.get(feeling) ?? 0) + 1);
  }
  return {
    years,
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
