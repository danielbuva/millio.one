// MILLIO_HISTORY_BENCH=1 pnpm test tests/journal/review-performance.test.ts --silent=false --reporter=verbose
import { it, expect } from "vitest";
import type { JournalEntry } from "@/convex/model";
import { summarize } from "@/components/original/features/insights-data";
import {
  memories,
  yearInReflection,
} from "@/components/original/features/retrospective-data";
import { originOptions } from "@/lib/journal/classic-catalog";

const now = new Date("2026-12-11T18:00Z");

function history(size: number) {
  return Array.from({ length: size }, (_, i): JournalEntry => {
    const time = now.getTime() - i * 3_600_000 * 3;
    const daily = i % 8 === 2;
    return {
      entryId: String(i),
      version: 1,
      updatedAt: time,
      occurredAt: time,
      timeZone: "America/Los_Angeles",
      title: "",
      body: "",
      answers: [
        {
          prompt: "how are you?",
          response: "a quiet afternoon by the lake. ".repeat(8),
        },
      ],
      kind: daily ? "daily" : "mood",
      ...(daily ? {} : { mood: (i % 5) + 1 }),
      reflection: {
        description: [],
        origin: [originOptions[i % originOptions.length]],
        ...(daily ? { sleep: i % 5 } : {}),
      },
    };
  });
}

function run(
  label: string,
  entries: JournalEntry[],
  fn: (rows: JournalEntry[]) => number,
) {
  for (const fresh of [true, false]) {
    const samples: number[] = [];
    for (let i = 0; i < 16; i++) {
      const rows = fresh ? entries.map((entry) => ({ ...entry })) : entries;
      const start = performance.now();
      const count = fn(rows);
      if (i) samples.push(performance.now() - start);
      expect(count).toBeGreaterThan(0);
    }
    samples.sort((a, b) => a - b);
    console.log(
      label,
      fresh ? "new" : "same",
      ...[7, 13, 14].map((i) => samples[i].toFixed(3)),
    );
  }
}

it.runIf(process.env.MILLIO_HISTORY_BENCH === "1")(
  "measures a long journal",
  () => {
    for (const size of [24, 240, 960, 10000]) {
      console.log({ size });
      const entries = history(size);
      run("insights", entries, (rows) => summarize(rows, [], now).entries);
      run("year", entries, (rows) => yearInReflection(rows, 2026).count);
      run("memories", entries, (rows) => memories(rows, now).others.length);
    }
  },
  30000,
);

it("bounds time zone work by the selected year and anniversary windows", () => {
  const rows = history(10_000);
  let reads = 0;
  for (const row of rows) {
    const zone = row.timeZone;
    Object.defineProperty(row, "timeZone", {
      get() {
        reads++;
        return zone;
      },
    });
  }
  const data = memories(rows, now);
  expect(data.matches.length).toBeGreaterThan(0);
  // Eight per day across three three-day windows, plus today and yesterday.
  expect(reads).toBeLessThanOrEqual(88);
  reads = 0;
  const year = yearInReflection(rows, 2026);
  expect(year.years.size).toBe(4);
  // Outside the selected year, only records near New Year need checking.
  expect(reads).toBeLessThanOrEqual(year.count + 4 * 2 * 8);
});
