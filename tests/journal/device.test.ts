import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JournalDevice } from "@/lib/journal/device";
import { demoEntries } from "@/lib/journal/demo";
import { enqueue, pendingWrite, updateDraft } from "@/lib/journal/queue";
import {
  cacheRecent,
  clearOwnerJournal,
  readOwner,
} from "@/lib/journal/storage";

const [entry, other] = demoEntries(new Date("2025-01-01T21:20:00Z"));
const owners: string[] = [];
function newOwner() {
  const id = crypto.randomUUID();
  owners.push(id);
  return id;
}
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(owners.splice(0).map((id) => clearOwnerJournal(id, true)));
});

describe("private device storage", () => {
  it("keeps journals in memory until explicitly trusted", async () => {
    const id = newOwner();
    const device = new JournalDevice(id, "a");
    await device.refresh();
    await device.update((state) => updateDraft(state, "a", entry));
    expect((await readOwner(id)).state).toBeUndefined();
    await device.setDurable(true);
    expect((await readOwner(id)).state?.drafts[0].entry).toEqual(entry);
    const reopened = new JournalDevice(id, "b");
    await reopened.refresh();
    expect(reopened.getSnapshot().state.drafts[0].entry).toEqual(entry);
  });

  it("retains existing volatile drafts when another tab enables trusted storage", async () => {
    const id = newOwner();
    const device = new JournalDevice(id, "a");
    const second = new JournalDevice(id, "b");
    await device.refresh();
    await second.refresh();
    await device.update((s) => updateDraft(s, "a", entry));
    await second.setDurable(true);
    await second.update((s) => updateDraft(s, "b", other));
    await device.refresh();
    expect((await readOwner(id)).state?.drafts).toHaveLength(2);
    expect(device.getSnapshot().durable).toBe(true);
  });

  it("preserves queued writes in a single atomic transition from draft to outbox", async () => {
    const id = newOwner();
    const device = new JournalDevice(id, "a");
    await device.refresh();
    await device.setDurable(true);
    const first = device.update((state) => updateDraft(state, "a", entry));
    const op = pendingWrite(entry, "put");
    const second = device.update((state) => enqueue(state, "a", op));
    await Promise.all([first, second]);
    const reopened = new JournalDevice(id, "b");
    await reopened.refresh();
    expect(reopened.getSnapshot().state).toEqual({ drafts: [], queue: [op] });
  });

  it("serializes transactions from different windows, scoped to the authenticated owner", async () => {
    const id = newOwner();
    const devices = ["a", "b"].map((tab) => new JournalDevice(id, tab));
    await Promise.all(devices.map((d) => d.refresh()));
    await Promise.all(devices.map((d) => d.setDurable(true)));
    await Promise.all(
      devices.map((d, i) =>
        d.update((s) => updateDraft(s, d.writer, i ? other : entry)),
      ),
    );
    expect((await readOwner(id)).state?.drafts).toHaveLength(2);
    expect((await readOwner(newOwner())).state).toBeUndefined();
  });

  it("rejects cleanup with unfinished work, then removes only the selected owner's drafts, queue, and cache", async () => {
    const [alice, bob] = [newOwner(), newOwner()];
    const device = new JournalDevice(alice, "editor");
    const otherDevice = new JournalDevice(bob, "other");
    for (const d of [device, otherDevice]) {
      await d.refresh();
      await d.setDurable(true);
      await d.update((s) => updateDraft(s, d.writer, entry));
      await d.cache([entry]);
    }
    await expect(device.prepareLogout()).rejects.toThrow();
    await expect(device.setDurable(false)).rejects.toThrow();
    await device.prepareLogout(true);
    expect(await readOwner(alice)).toEqual({ state: undefined, recent: [] });
    expect((await readOwner(bob)).state?.drafts).toHaveLength(1);
    await cacheRecent(alice, [entry]);
    expect((await readOwner(alice)).recent).toEqual([]);
  });

  it("never reports a failed disk write as durable or clears the last recoverable draft", async () => {
    const id = newOwner();
    const device = new JournalDevice(id, "a");
    await device.refresh();
    await device.setDurable(true);
    await device.update((s) => updateDraft(s, "a", entry));
    vi.stubGlobal("indexedDB", undefined);
    await expect(
      device.update((s) => enqueue(s, "a", pendingWrite(other, "put"))),
    ).rejects.toThrow();
    expect(device.getSnapshot()).toMatchObject({
      failed: true,
      state: { drafts: [{ entry }], queue: [] },
    });
    vi.unstubAllGlobals();
    await device.refresh();
    expect(device.getSnapshot().state.drafts[0].entry).toEqual(entry);
  });

  it("checks disk at logout even when this tab still believes persistence is off", async () => {
    const id = newOwner();
    const older = new JournalDevice(id, "older");
    const trusted = new JournalDevice(id, "new");
    await older.refresh();
    await trusted.refresh();
    await trusted.setDurable(true);
    await trusted.update((s) => updateDraft(s, trusted.writer, other));
    await trusted.cache([entry]);
    expect(older.getSnapshot().durable).toBe(false);
    await expect(older.prepareLogout()).rejects.toThrow();
    expect((await readOwner(id)).state?.drafts).toHaveLength(1);
    await older.prepareLogout(true);
    expect(await readOwner(id)).toEqual({ state: undefined, recent: [] });
  });

  it("rejects a stale tab write after another tab clears this owner", async () => {
    const id = newOwner();
    const device = new JournalDevice(id, "a");
    await device.refresh();
    await device.setDurable(true);
    await clearOwnerJournal(id, true);
    await expect(
      device.update((s) => updateDraft(s, "a", entry)),
    ).rejects.toThrow();
    expect((await readOwner(id)).state).toBeUndefined();
  });
});

it("caches only changes to the most recent page, and writes again after a purge", async () => {
  const id = newOwner();
  const device = new JournalDevice(id, "cache");
  await device.refresh();
  await device.setDurable(true);
  const changed = vi.fn();
  const unsubscribe = device.subscribe(changed);
  const rows = Array.from({ length: 144 }, (_, i) => ({
    ...entry,
    entryId: String(i),
  }));
  // Loading five older pages must not trigger five more writes or renders.
  for (let size = 24; size <= 144; size += 24) {
    await device.cache(rows.slice(0, size));
  }
  expect(changed).toHaveBeenCalledTimes(1);
  const edit = { ...rows[0], body: "new text" };
  const revised = [edit, ...rows.slice(1)];
  await device.cache(revised);
  expect((await readOwner(id)).recent[0].body).toBe("new text");
  await Promise.all([device.cache(rows), device.cache(revised)]);
  expect((await readOwner(id)).recent[0].body).toBe("new text");
  await device.cache([]);
  expect((await readOwner(id)).recent).toEqual([]);
  await device.cache(revised);
  await device.prepareLogout();
  await device.cache(revised);
  expect(await readOwner(id)).toEqual({ state: undefined, recent: [] });
  await device.refresh();
  await device.setDurable(true);
  await device.cache(revised);
  expect((await readOwner(id)).recent).toEqual(revised.slice(0, 24));
  unsubscribe();
});
