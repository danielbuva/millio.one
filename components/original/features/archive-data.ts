import type { EntryKind, JournalEntry } from "@/convex/model";
import { buildSearchText } from "@/lib/journal/content";
import { calendarKey, dayOf, entryTags, ritualName } from "../journey-data";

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

export { calendarKey, dayOf };

export function searchEntries(
  entries: JournalEntry[],
  filters: SearchFilters,
  index?: WeakMap<JournalEntry, string>,
) {
  const terms = filters.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length && !filters.activity && !filters.date && !filters.feeling)
    return entries;
  return entries.filter((entry) => {
    if (filters.activity && entry.kind !== filters.activity) return false;
    if (filters.date && dayOf(entry) !== filters.date) return false;
    if (
      filters.feeling &&
      !entry.reflection?.description.includes(filters.feeling)
    )
      return false;
    if (!terms.length) return true;

    let searchable = index?.get(entry);
    if (searchable === undefined) {
      searchable = [
        activities[entry.kind],
        ritualName(entry),
        ...entryTags(entry),
        buildSearchText(entry),
      ]
        .join("\n")
        .toLowerCase();
      index?.set(entry, searchable);
    }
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
