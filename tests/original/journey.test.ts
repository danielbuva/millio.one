import { expect, it } from "vitest";
import { dateText, dayKey, timeText } from "@/components/original/journey-data";
import { demoEntries } from "@/lib/journal/demo";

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
