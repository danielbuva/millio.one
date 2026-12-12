import type { EntryKind, JournalEntry } from "@/convex/model";
import { buildSearchText } from "@/lib/journal/content";
import { entryTags, ritualName } from "../journey-data";

export const activities = {
  daily: "morning preparation",
  nightly: "evening reflection",
  mood: "mood check-in",
  note: "journal",
  breathing: "breathing",
  meditation: "meditation",
} satisfies Record<EntryKind, string>;

export interface SearchFilters {
  text: string;
  activity: string;
  feeling: string;
  date: string;
}

export const emptyFilters: SearchFilters = {
  text: "",
  activity: "",
  feeling: "",
  date: "",
};

// Keep day keys identical to HTML date values even when a browser chooses
// a different ordering or punctuation for its localized dates.
export function calendarKey(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

let formatter: Intl.DateTimeFormat | undefined;
let lastZone: string | undefined;
export function dayOf(entry: JournalEntry) {
  if (!formatter || lastZone !== entry.timeZone) {
    lastZone = entry.timeZone;
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: lastZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }
  const parts = formatter.formatToParts(entry.occurredAt);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

export function searchEntries(entries: JournalEntry[], filters: SearchFilters) {
  const terms = filters.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (filters.activity && entry.kind !== filters.activity) return false;
    if (filters.date && dayOf(entry) !== filters.date) return false;
    if (
      filters.feeling &&
      !entry.reflection?.description.includes(filters.feeling)
    )
      return false;
    if (!terms.length) return true;

    const searchable = [
      activities[entry.kind],
      ritualName(entry),
      ...entryTags(entry),
      buildSearchText(entry),
    ]
      .join("\n")
      .toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
}

// Work at local noon so midnight offsets and daylight saving changes do not
// shift the calendar. Historical dates retain the zone they were written in.
export function monthDays(selected: string) {
  const date = new Date(`${selected}T12:00:00`);
  const year = date.getFullYear();
  const month = date.getMonth();
  const first = new Date(year, month, 1, 12);
  const total = new Date(year, month + 1, 0, 12).getDate();
  return {
    first,
    offset: (first.getDay() + 6) % 7,
    dates: Array.from(
      { length: total },
      (_, i) => new Date(year, month, i + 1, 12),
    ),
  };
}

export function adjacentMonth(first: Date, step: -1 | 1) {
  return calendarKey(
    new Date(first.getFullYear(), first.getMonth() + step, 1, 12),
  );
}
