import { expect, it, vi } from "vitest";
import {
  dateText,
  dayKey,
  timeText,
  groupByDay,
  journeyDates,
} from "@/components/original/journey-data";
import { demoEntries } from "@/lib/journal/demo";

it("counts yesterday in the recorded zone across the viewer's DST change", () => {
  const sunday = new Date("2026-03-08T23:30Z");
  const saturday = Date.parse("2026-03-07T21:00Z");
  expect(dateText(saturday, "UTC", sunday).relative).toBe("yesterday");
  const leap = new Date("2024-03-01T01:00Z");
  expect(dateText(Date.parse("2024-02-29T12:00Z"), "UTC", leap).relative).toBe(
    "yesterday",
  );
});

it("uses each entry's zone and recomputes relative dates across midnight", () => {
  const occurredAt = Date.parse("2026-02-02T02:30:00Z");
  const now = new Date("2026-02-02T13:00:00Z");
  const [sample] = demoEntries(now);
  for (const timeZone of [
    "America/Los_Angeles",
    "Asia/Tokyo",
    "America/Los_Angeles",
  ]) {
    const local = timeZone === "Asia/Tokyo";
    expect(dayKey(occurredAt, timeZone)).toBe(
      local ? "2026-02-02" : "2026-02-01",
    );
    expect(timeText({ ...sample, occurredAt, timeZone })).toBe(
      local ? "11:30 AM" : "6:30 PM",
    );
    expect(dateText(occurredAt, timeZone, now)).toEqual(
      local
        ? { relative: "today", date: "February 2" }
        : { relative: "yesterday", date: "February 1" },
    );
    expect(
      dateText(occurredAt, timeZone, new Date("2026-02-05T12:00Z")).relative,
    ).toBe(local ? "monday" : "sunday");
  }
});

it("groups by original calendar day, preserving entry order across time zones", () => {
  const now = new Date("2024-03-01T03:00Z");
  const at = now.getTime() - 60_000;
  const entries = demoEntries(now)
    .slice(0, 3)
    .map((entry, i) => ({
      ...entry,
      timeZone: i === 1 ? "Asia/Tokyo" : "America/Los_Angeles",
      occurredAt: at - i * 60_000,
    }));
  const days = groupByDay(entries);
  expect([...days.keys()]).toEqual(["2024-02-29", "2024-03-01"]);
  expect(days.get("2024-02-29")).toEqual([entries[0], entries[2]]);
  const dateFor = journeyDates(now);
  for (const [key, group] of days) {
    expect(dateFor(key, group[0]).relative).toBe("today");
  }
  const tomorrow = journeyDates(new Date("2024-03-02T03:00Z"));
  for (const [key, group] of days) {
    expect(tomorrow(key, group[0]).relative).toBe("yesterday");
  }
});

it("reuses at most four formatter types per zone, even across interleaved trips", () => {
  const entries = demoEntries(new Date("2026-02-03T12:00Z"));
  const zones = ["Asia/Tokyo", "Europe/London", "America/Los_Angeles"];
  const format = vi.spyOn(Intl, "DateTimeFormat");
  const dateFor = journeyDates(new Date("2026-03-01T12:00Z"));
  for (let i = 0; i < 240; i++) {
    const entry = {
      ...entries[i % entries.length],
      timeZone: zones[i % zones.length],
    };
    const key = dayKey(entry.occurredAt, entry.timeZone);
    dateFor(key, entry);
    timeText(entry);
    dayKey(entry.occurredAt);
  }
  expect(format.mock.calls.length).toBeLessThanOrEqual(zones.length * 4);
});
