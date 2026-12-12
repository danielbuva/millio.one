import { describe, expect, it } from "vitest";
import type { JournalEntry } from "@/convex/model";
import { summarize } from "@/components/original/features/insights-data";
import {
  memories,
  yearInReflection,
} from "@/components/original/features/retrospective-data";

function entry(date: string, extra: Partial<JournalEntry> = {}): JournalEntry {
  return {
    entryId: date,
    version: 1,
    updatedAt: Date.parse(date),
    occurredAt: Date.parse(date),
    timeZone: "UTC",
    title: "",
    body: "a moment",
    kind: "note",
    answers: [],
    ...extra,
  };
}

describe("memories", () => {
  it("looks back by calendar day, including a short February and an entry written overseas", () => {
    const data = memories(
      [
        entry("2024-03-31"),
        entry("2024-03-25T03:00Z", { timeZone: "America/New_York" }),
        entry("2024-02-29"),
        entry("2023-03-31"),
        entry("2023-03-26", {
          body: "",
          kind: "meditation",
          durationSeconds: 60,
        }),
        entry("2023-03-24"),
      ],
      new Date(2024, 2, 31, 10),
    );
    expect(data.matches.map((item) => item.label)).toEqual([
      "a week ago",
      "a month ago",
      "a year ago",
    ]);
    expect(data.others.map((item) => item.entryId)).toEqual(["2023-03-24"]);
  });

  it("keeps the year and month the writer saw and only counts written responses", () => {
    const data = yearInReflection(
      [
        entry("2025-01-01T02:00Z", {
          timeZone: "America/New_York",
          body: "",
          kind: "mood",
          answers: [
            { prompt: "describe your day", response: "a cold afternoon" },
          ],
        }),
        entry("2024-12-31", {
          kind: "meditation",
          body: "",
          durationSeconds: 90,
        }),
        entry("2025-01-01"),
      ],
      2024,
    );
    expect(data).toMatchObject({ days: 1, count: 2, words: 3, seconds: 90 });
    expect(data.months[11].first?.kind).toEqual("mood");
  });
});

describe("mood comparisons", () => {
  const now = new Date(2026, 4, 21);
  const rows = [1, 2, 4, 5].flatMap((mood, i) => {
    const date = `2026-05-1${i}`;
    return [
      entry(date, {
        kind: "daily",
        reflection: { description: [], origin: [], sleep: mood - 1 },
      }),
      entry(`${date}T12:00Z`, {
        kind: "mood",
        mood,
        reflection: { description: [], origin: [i < 2 ? "work" : "friends"] },
      }),
    ];
  });
  it("compares chosen topics and equally weighted paired days", () => {
    const { comparisons } = summarize(
      [
        ...rows,
        entry("2026-05-10T14:00Z", { kind: "mood", mood: 5 }),
        entry("2026-05-16", {
          kind: "daily",
          reflection: { origin: [], description: [], sleep: 0 },
        }),
      ],
      [],
      now,
    );
    expect(comparisons.find((c) => c.name === "work")?.groups[0]).toMatchObject(
      { average: 1.5, count: 2 },
    );
    expect(
      comparisons.find((c) => c.name === "sleep")?.groups[1],
    ).toMatchObject({ average: 2.5, count: 2 });
  });
  it("omits comparisons if a group has only one observation", () => {
    expect(summarize(rows.slice(2), [], now).comparisons).toEqual([]);
  });
});

it("handles local midnight on both sides of the date line when filtering UTC candidates", () => {
  const rows = [
    entry("2025-01-01T03:00Z", { timeZone: "Pacific/Honolulu" }),
    entry("2024-12-31T17:00Z", { timeZone: "Pacific/Kiritimati" }),
    entry("2024-12-25T03:00Z", { timeZone: "Pacific/Honolulu" }),
    entry("2024-12-23T17:00Z", { timeZone: "Pacific/Kiritimati" }),
  ];
  const data = memories(rows, new Date(2024, 11, 31, 12));
  expect(data.matches.map((item) => item.label)).toEqual([
    "a week ago",
    "a week ago",
  ]);
  expect(data.others).toEqual([]);
  const annual = yearInReflection(rows, 2025);
  expect(annual.count).toBe(1);
  expect(annual.months[0].first).toEqual(rows[1]);
  expect(annual.years).toEqual(new Set([2024, 2025]));
});

it("counts overlapping tags once apiece and excludes untagged moods from comparisons", () => {
  const rows = [
    ["work", "friends"],
    ["work", "work"],
    ["friends"],
    ["family"],
    [],
  ].map((origin, i) =>
    entry(`2026-05-1${i}`, {
      kind: "mood",
      mood: i + 1,
      reflection: { description: [], origin },
    }),
  );
  const { comparisons } = summarize(rows, [], new Date(2026, 4, 21));
  expect(
    comparisons.map((c) => [c.name, ...c.groups.map((g) => g.average)]),
  ).toEqual([
    ["friends", 2, 3],
    ["work", 1.5, 3.5],
  ]);
});
