import { afterEach, describe, expect, it, vi } from "vitest";
import { paperMotion, swipeDirection } from "@/components/original/navigation";
import { turnJournalPage } from "@/components/original/turn-journal-page";

describe("paired page motion", () => {
  it.each([
    ["home", "mood"],
    ["mood", "journey"],
    ["journey", "home"],
  ])("moves the paper left going from %s to %s", (from, to) => {
    expect(paperMotion(from, to)).toBe("left");
    expect(paperMotion(to, from)).toBe("right");
  });

  it.each(["calendar", "search", "bookmarks", "memories", "year", "letters"])(
    "returns down from %s",
    (screen) => {
      expect(paperMotion("journey", screen)).toBe("up");
      expect(paperMotion(screen, "journey")).toBe("down");
    },
  );

  it("leaves unrelated screens and refreshes alone", () => {
    expect(paperMotion("home", "home")).toBeNull();
    expect(paperMotion("journey", "entry/17")).toBeNull();
    expect(paperMotion("mood", "mood/check-in")).toBeNull();
  });
});

describe("touch gestures", () => {
  it("follows the finger, including horizontal turns on long pages", () => {
    expect(swipeDirection(-90, 9, 180, 100, 500)).toBe("right");
    expect(swipeDirection(104, -24, 180, 100, 500)).toBe("left");
    expect(swipeDirection(-5, -94, 180, 0, 0)).toBe("up");
    expect(swipeDirection(11, 84, 180, 0, 0)).toBe("down");
  });

  it("leaves room for native scrolling until the pane reaches its edge", () => {
    expect(swipeDirection(8, -120, 180, 0, 400)).toBeNull();
    expect(swipeDirection(8, -120, 180, 180, 400)).toBeNull();
    expect(swipeDirection(8, 120, 180, 400, 400)).toBeNull();
    expect(swipeDirection(8, -120, 180, 400, 400)).toBe("up");
    expect(swipeDirection(8, 120, 180, 0, 400)).toBe("down");
  });

  it("ignores small, diagonal or slow gestures", () => {
    expect(swipeDirection(32, -15, 90, 0, 0)).toBeNull();
    expect(swipeDirection(-110, 165, 180, 0, 0)).toBeNull();
    expect(swipeDirection(0, -84, 900, 0, 0)).toBeNull();
  });
});

describe("journal snapshot timing", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("skips snapshots for readers who prefer reduced motion", () => {
    const startViewTransition = vi.fn();
    vi.stubGlobal("document", { startViewTransition });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const update = vi.fn();
    turnJournalPage("home", "write", update);
    expect(update).toHaveBeenCalledOnce();
    expect(startViewTransition).not.toHaveBeenCalled();
  });

  it("does not replay an old page when a reader turns twice quickly", async () => {
    const snapshots: (() => void)[] = [];
    const dataset = {};
    const page = { href: "#mood" };
    const end = Promise.withResolvers<void>();
    vi.stubGlobal("document", {
      documentElement: { dataset },
      startViewTransition(update: () => void) {
        snapshots.push(update);
        return { skipTransition() {}, finished: end.promise };
      },
    });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("location", page);
    const first = vi.fn();
    const second = vi.fn();
    turnJournalPage("home", "mood", first);
    page.href = "#insights";
    turnJournalPage("mood", "insights", second);
    expect(dataset).toEqual({ paperMotion: "up" });
    for (const update of snapshots) update();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
    end.resolve();
    await end.promise;
    expect(dataset).toEqual({});
  });
});
