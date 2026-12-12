// MILLIO_HISTORY_BENCH=1 pnpm test tests/journal/history-performance.test.ts --silent=false --reporter=verbose
// App-side data work only. No DOM, network, profile or device data.
import { expect, it } from "vitest";
import type { JournalEntry } from "@/convex/model";
import {
  groupByDay,
  journeyDates,
  timeText,
} from "@/components/original/journey-data";
import {
  dayOf,
  emptyFilters,
  searchEntries,
} from "@/components/original/features/archive-data";

const now = new Date("2026-12-11T18:00Z");
const zones = ["America/Los_Angeles", "America/New_York", "Asia/Tokyo"];

function history(size: number) {
  return Array.from({ length: size }, (_, i): JournalEntry => {
    const time = now.getTime() - i * 12 * 3600_000;
    return {
      entryId: String(i),
      version: 1,
      updatedAt: time,
      occurredAt: time,
      timeZone: zones[Math.floor(i / 48) % zones.length],
      title: "",
      body: "",
      answers: [
        {
          prompt: "what mattered today?",
          response: "a quiet afternoon by the lake. ".repeat(8),
        },
        {
          prompt: "what are you grateful for?",
          response: i % 10 ? "stillness" : "garden walks",
        },
      ],
      kind: "mood",
      mood: (i % 5) + 1,
      reflection: { description: ["calm"], origin: ["friends"] },
    };
  });
}

function measure(
  size: number,
  label: string,
  task: (entries: JournalEntry[]) => number,
) {
  const samples: number[] = [];
  for (let i = 0; i < 16; i++) {
    const entries = history(size);
    const start = performance.now();
    const count = task(entries);
    if (i) samples.push(performance.now() - start);
    expect(count).toBeGreaterThan(0);
  }
  samples.sort((a, b) => a - b);
  console.log(
    [
      size,
      label,
      "median / p90 / max ms",
      ...[7, 13, 14].map((i) => samples[i].toFixed(3)),
    ].join(" "),
  );
}

it.runIf(process.env.MILLIO_HISTORY_BENCH === "1")(
  "measures journal history work",
  () => {
    for (const size of [24, 240, 960]) {
      measure(size, "journey", (entries) => {
        const grouped = groupByDay(entries);
        const dateFor = journeyDates(now);
        let count = 0;
        for (const [key, group] of grouped) {
          count += dateFor(key, group[0]).date.length;
          for (const entry of group) count += timeText(entry).length;
        }
        return count;
      });
      measure(size, "calendar: 7 selections", (entries) => {
        let count = 0;
        const calendar = groupByDay(entries);
        for (let i = 0; i < 7; i++) {
          const selected = dayOf(entries[i * 2]);
          const matches = calendar.get(selected) ?? [];
          expect(matches.length).toEqual(
            groupByDay(matches).get(selected)?.length,
          );
          count += matches.length;
        }
        return count;
      });
      measure(size, "search: 6 prefixes", (entries) => {
        let count = 0;
        const index = new WeakMap<JournalEntry, string>();
        for (const text of ["g", "ga", "gar", "gard", "garde", "garden"]) {
          const results = searchEntries(
            entries,
            { ...emptyFilters, text },
            index,
          );
          const days = new Set(results.map(dayOf));
          count += days.size;
        }
        return count;
      });
    }
  },
  30000,
);
