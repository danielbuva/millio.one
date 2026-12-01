import { describe, expect, it, vi } from "vitest";
import { breathAt } from "../../components/journal/breath-clock";
import { DraftWriter } from "../../components/journal/draft-writer";
import {
  entryDate,
  formatSession,
  newEntry,
} from "../../components/journal/presentation";

describe("draft persistence", () => {
  it("keeps the first edit and coalesces later keystrokes before a navigation flush", async () => {
    vi.useFakeTimers();
    try {
      const store = vi.fn(async () => {});
      const writer = new DraftWriter(store, () => {});
      const entry = newEntry("daily");
      writer.change({ ...entry, body: "a" });
      await writer.flush();
      writer.change({ ...entry, body: "ab" });
      writer.change({ ...entry, body: "abc" });
      expect(store).toHaveBeenCalledTimes(1);
      await writer.flush();
      await vi.advanceTimersByTimeAsync(250);
      expect(store).toHaveBeenCalledTimes(2);
      expect(store).toHaveBeenLastCalledWith({ ...entry, body: "abc" });
      expect(writer.status).toBe("draft");
    } finally {
      vi.useRealTimers();
    }
  });
  it("keeps failed text ready for retry and recovers on the next write", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("disk full"))
      .mockResolvedValue(undefined);
    const writer = new DraftWriter(save, () => {});
    const entry = { ...newEntry("nightly"), body: "a recoverable note" };
    writer.change(entry);
    expect(await writer.flush()).toBe(false);
    expect(writer.status).toBe("error");
    expect(await writer.flush()).toBe(true);
    expect(save).toHaveBeenLastCalledWith(entry);
  });
});
describe("journal presentation", () => {
  it("keeps historical entries on the day recorded in their own time zone", () => {
    const occurredAt = Date.parse("2025-03-09T07:59:00Z");
    expect(
      entryDate(
        { occurredAt, timeZone: "America/Los_Angeles" },
        { month: "short", day: "numeric" },
      ),
    ).toBe("Mar 8");
    expect(
      entryDate(
        { occurredAt, timeZone: "Asia/Tokyo" },
        { month: "short", day: "numeric" },
      ),
    ).toBe("Mar 9");
  });
  it("derives phase from elapsed time across throttled ticks and exact boundaries", () => {
    expect(breathAt(3999, 4).phase).toBe("Breathe in");
    expect(breathAt(4000, 4)).toMatchObject({
      phase: "Hold gently",
      seconds: 4,
      scale: 1,
    });
    expect(breathAt(8700, 4).phase).toBe("Breathe out");
    expect(breathAt(16000, 4)).toMatchObject({
      phase: "Breathe in",
      scale: 0.72,
    });
    expect(formatSession(61.7)).toBe("1:01");
  });
});
