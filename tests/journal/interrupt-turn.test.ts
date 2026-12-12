import { expect, it, vi } from "vitest";
import { turnJournalPage } from "@/components/original/turn-journal-page";

it("retires a pending snapshot immediately if a new turn prefers reduced motion", async () => {
  const media = { matches: false };
  const root = { dataset: {} };
  const finished = Promise.withResolvers<void>();
  const skipTransition = vi.fn();
  const pending = vi.fn((_update: () => void) => ({
    finished: finished.promise,
    skipTransition,
  }));
  vi.stubGlobal("document", {
    documentElement: root,
    startViewTransition: pending,
  });
  vi.stubGlobal("location", { href: "#write" });
  vi.stubGlobal("matchMedia", () => media);
  try {
    const first = vi.fn();
    const second = vi.fn();
    turnJournalPage("home", "write", first);
    expect(root.dataset).toEqual({ paperMotion: "up" });
    media.matches = true;
    turnJournalPage("home", "write", second);
    expect(root.dataset).toEqual({});
    expect(skipTransition).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
    // A skipped update can still run after the new page was committed.
    pending.mock.calls[0][0]();
    expect(first).not.toHaveBeenCalled();
  } finally {
    finished.resolve();
    await finished.promise;
    vi.unstubAllGlobals();
  }
});
