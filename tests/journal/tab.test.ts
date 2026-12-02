import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { demoEntries } from "@/lib/journal/demo";
import { updateDraft } from "@/lib/journal/queue";
import { deviceForTab } from "@/lib/journal/tab";
import { withClosedEditors } from "@/lib/journal/editor-lock";

afterEach(() => {
  vi.unstubAllGlobals();
});
it("retains a volatile draft across a client remount under its verified owner only", async () => {
  vi.stubGlobal("window", new EventTarget());
  const owner = crypto.randomUUID();
  const d = deviceForTab(owner);
  await d.refresh();
  const [entry] = demoEntries(new Date());
  await d.update((s) => updateDraft(s, d.writer, entry));
  expect(deviceForTab(owner)).toBe(d);
  expect(deviceForTab(crypto.randomUUID()).getSnapshot().state.drafts).toEqual(
    [],
  );
  await d.prepareLogout(true);
  expect(deviceForTab(owner)).not.toBe(d);
  expect(d.getSnapshot().state.drafts).toEqual([]);
});
it("blocks unconfirmed logout while a sibling tab holds a volatile draft lock", async () => {
  const request = vi.fn(
    async (
      _name: string,
      _options: unknown,
      callback: (lock: null) => Promise<unknown>,
    ) => callback(null),
  );
  vi.stubGlobal("navigator", { locks: { request } });
  const cleanup = vi.fn(async () => true);
  await expect(withClosedEditors("one", false, cleanup)).rejects.toThrow(
    "other Millio tabs",
  );
  expect(cleanup).not.toHaveBeenCalled();
  await expect(withClosedEditors("one", true, cleanup)).resolves.toBe(true);
  expect(cleanup).toHaveBeenCalledOnce();
});
