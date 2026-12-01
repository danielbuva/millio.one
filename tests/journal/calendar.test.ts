import { expect, it } from "vitest";
import { moodWindow } from "@/lib/journal/calendar";
import { demoEntries } from "@/lib/journal/demo";

it("uses local midnight on both sides of a 30-calendar-day window", () => {
  for (const date of [
    new Date(2025, 2, 11, 0, 1),
    new Date(2025, 10, 3, 23, 59),
    new Date(2024, 0, 1, 0, 0),
  ]) {
    const { from, to } = moodWindow(date);
    const start = new Date(from);
    const end = new Date(to);
    expect(start.getHours()).toBe(0);
    expect(end.getHours()).toBe(0);
    start.setDate(start.getDate() + 30);
    expect(start.getTime()).toBe(to);
    expect(from).toBeLessThanOrEqual(date.getTime());
    expect(to).toBeGreaterThan(date.getTime());
    expect(demoEntries(date).every((e) => e.occurredAt <= date.getTime())).toBe(
      true,
    );
  }
});
