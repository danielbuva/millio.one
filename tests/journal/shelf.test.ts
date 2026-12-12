import { describe, expect, it } from "vitest";
import { checkContent } from "@/convex/journalRules";
import type { EntryContent, JournalEntry } from "@/convex/model";
import { summarize } from "@/components/original/features/insights-data";
import { slideBetween } from "@/components/original/navigation";

const base: EntryContent = {
  kind: "note",
  occurredAt: Date.UTC(2026, 11, 10, 12),
  timeZone: "UTC",
  title: "",
  body: "a free page",
  answers: [],
};

describe("vertical transitions", () => {
  it.each([
    ["home", "write"],
    ["mood", "insights"],
    ["sit", "mood"],
  ])("slides up from %s to %s and down on return", (from, to) => {
    expect(slideBetween(from, to)).toBe("up");
    expect(slideBetween(to, from)).toBe("down");
  });

  it("leaves unrelated routes alone", () => {
    expect(slideBetween("home", "mood")).toBeNull();
    expect(slideBetween("write", "sit")).toBeNull();
    expect(slideBetween("journey", "insights")).toBeNull();
  });
});

describe("new entry kinds", () => {
  it("accepts free writing and a timed sit", () => {
    expect(() => checkContent(base)).not.toThrow();
    expect(() =>
      checkContent({
        ...base,
        kind: "meditation",
        body: "",
        durationSeconds: 600,
      }),
    ).not.toThrow();
  });
  it("rejects a blank or structured free page", () => {
    expect(() => checkContent({ ...base, body: "  \n " })).toThrow(
      "INVALID_ENTRY",
    );
    expect(() =>
      checkContent({ ...base, answers: [{ prompt: "p", response: "r" }] }),
    ).toThrow("INVALID_ENTRY");
  });
  it("rejects a sit without a duration or with a breathing pace", () => {
    expect(() => checkContent({ ...base, kind: "meditation" })).toThrow(
      "INVALID_ENTRY",
    );
    expect(() =>
      checkContent({
        ...base,
        kind: "meditation",
        durationSeconds: 60,
        paceSeconds: 4,
      }),
    ).toThrow("INVALID_ENTRY");
    expect(() => checkContent({ ...base, durationSeconds: 60 })).toThrow(
      "INVALID_ENTRY",
    );
  });
});

describe("insights", () => {
  it("summarizes the last 30 days on the device", () => {
    const now = new Date(2026, 11, 11, 18);
    const at = (days: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() - days);
      return d.getTime();
    };
    const entry = (
      id: string,
      days: number,
      extra: Partial<JournalEntry>,
    ): JournalEntry => ({
      ...base,
      entryId: id,
      version: 1,
      updatedAt: at(days),
      occurredAt: at(days),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...extra,
    });
    const data = summarize(
      [
        entry("a", 0, { body: "three small words" }),
        entry("b", 0, { kind: "meditation", body: "", durationSeconds: 600 }),
        entry("c", 2, {
          kind: "daily",
          body: "",
          reflection: { origin: ["work"], description: [], sleep: 3 },
        }),
        entry("old", 45, { body: "too old to count" }),
      ],
      [
        { entryId: "m", timeZone: "UTC", occurredAt: at(1), mood: 4 },
        { entryId: "n", timeZone: "UTC", occurredAt: at(3), mood: 2 },
      ],
      now,
    );
    expect(data.days).toHaveLength(30);
    expect(data.entries).toBe(3);
    expect(data.activeDays).toBe(2);
    expect(data.stillMinutes).toBe(10);
    expect(data.words).toBe(3);
    expect(data.moodAverage).toBe(3);
    expect(data.ratings).toEqual([{ label: "sleep", average: 4, count: 1 }]);
    expect(data.influences).toEqual([["work", 1]]);
  });
});
