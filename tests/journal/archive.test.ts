import { describe, expect, it } from "vitest";
import type { JournalEntry } from "@/convex/model";
import {
  adjacentMonth,
  calendarKey,
  dayOf,
  emptyFilters,
  monthDays,
  searchEntries,
} from "@/components/original/features/archive-data";

const entry: JournalEntry = {
  entryId: "midnight",
  version: 1,
  updatedAt: Date.UTC(2024, 2, 1, 1),
  occurredAt: Date.UTC(2024, 2, 1, 1),
  timeZone: "America/Los_Angeles",
  kind: "mood",
  title: "A long walk",
  mood: 4,
  body: "",
  reflection: { origin: ["friends"], description: ["happy", "relieved"] },
  answers: [{ prompt: "what helped?", response: "the smell of jasmine" }],
};

describe("journey archive", () => {
  it("keeps dates in the entry's original time zone", () => {
    expect(dayOf(entry)).toBe("2024-02-29");
    expect(dayOf({ ...entry, timeZone: "Asia/Tokyo" })).toBe("2024-03-01");
  });

  it("lays out leap days on a Monday-first calendar and crosses year boundaries", () => {
    const february = monthDays("2024-02-29");
    expect(february.offset).toBe(3);
    expect(february.dates).toHaveLength(29);
    expect(calendarKey(february.dates[28])).toBe("2024-02-29");
    const january = monthDays("2024-01-31");
    expect(january.offset).toBe(0);
    expect(adjacentMonth(january.first, -1)).toBe("2023-12-01");
    expect(adjacentMonth(january.first, 1)).toBe("2024-02-01");
  });

  it("matches across tags, writing and activities while intersecting the filters", () => {
    const filters = {
      text: "  Friends   JASMINE mood walk ",
      activity: "mood",
      date: "2024-02-29",
      feeling: "relieved",
    };
    expect(searchEntries([entry], filters)).toEqual([entry]);
    for (const mismatch of [
      { text: "jasmine winter" },
      { activity: "daily" },
      { feeling: "calm" },
      { date: "2024-03-01" },
    ]) {
      expect(searchEntries([entry], { ...filters, ...mismatch })).toEqual([]);
    }
    expect(searchEntries([entry], emptyFilters)).toEqual([entry]);
  });
});

it("indexes each matching entry once and rechecks replacement content", () => {
  let reads = 0;
  const old = {
    ...entry,
    get body() {
      reads++;
      return "moonlight";
    },
  };
  const index = new WeakMap<JournalEntry, string>();
  const find = (text: string, entries = [old]) =>
    searchEntries(entries, { ...emptyFilters, text }, index);
  expect(find("")).toHaveLength(1);
  expect(index.has(old)).toBe(false);
  for (const text of ["m", "mo", "moon", "moonlight"]) {
    expect(find(text)).toHaveLength(1);
  }
  expect(reads).toBe(1);
  const replacement = { ...entry, body: "sunrise" };
  expect(find("moonlight", [replacement])).toHaveLength(0);
  expect(find("sunrise", [replacement])).toHaveLength(1);
  const extra = { ...entry, entryId: "second", body: "sunflowers" };
  expect(find("sun", [replacement, extra])).toEqual([replacement, extra]);
  expect(find("sunflowers", [replacement])).toHaveLength(0);
});
