import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { JournalDevice } from "@/lib/journal/device";
import { demoEntries } from "@/lib/journal/demo";
import { updateDraft } from "@/lib/journal/queue";
import {
  clearOwnerJournal,
  DeviceCleanupUnavailable,
  readOwner,
} from "@/lib/journal/storage";

const [entry] = demoEntries(new Date(2025, 1, 4));
const owners: string[] = [];
async function session() {
  const owner = crypto.randomUUID();
  owners.push(owner);
  const device = new JournalDevice(owner, "this-tab");
  await device.refresh();
  return { owner, device };
}
afterEach(async () => {
  vi.unstubAllGlobals();
  for (const owner of owners.splice(0)) await clearOwnerJournal(owner, true);
});

it("ends the memory session only after explicit confirmation if disk cleanup remains unavailable", async () => {
  const { owner, device } = await session();
  await device.setDurable(true);
  await device.cache([entry]);
  vi.stubGlobal("indexedDB", undefined);
  await expect(device.prepareLogout()).rejects.toBeInstanceOf(
    DeviceCleanupUnavailable,
  );
  expect(device.getSnapshot().recent).toEqual([entry]);
  await expect(device.prepareLogout(false, true)).resolves.toBe("uncleared");
  expect(device.getSnapshot()).toMatchObject({
    durable: false,
    state: { drafts: [], queue: [] },
    recent: [],
  });
  vi.unstubAllGlobals();
  expect((await readOwner(owner)).recent).toEqual([entry]);
});

it("tries physical cleanup again even when fallback was approved", async () => {
  const { owner, device } = await session();
  await device.setDurable(true);
  await device.cache([entry]);
  vi.stubGlobal("indexedDB", undefined);
  await expect(device.prepareLogout()).rejects.toBeInstanceOf(
    DeviceCleanupUnavailable,
  );
  vi.unstubAllGlobals();
  await expect(device.prepareLogout(false, true)).resolves.toBe("cleared");
  expect(await readOwner(owner)).toEqual({ state: undefined, recent: [] });
});

it("never treats known unsaved drafts, a sibling's pending disk state, or lock errors as a storage outage", async () => {
  const { owner, device } = await session();
  const sibling = new JournalDevice(owner, "sibling");
  await sibling.refresh();
  await sibling.setDurable(true);
  await sibling.update((s) => updateDraft(s, "sibling", entry));
  for (const current of [device, sibling]) {
    await expect(current.prepareLogout(false, true)).rejects.toThrow(
      "unfinished",
    );
    await expect(current.prepareLogout()).rejects.not.toBeInstanceOf(
      DeviceCleanupUnavailable,
    );
  }
  expect((await readOwner(owner)).state?.drafts).toHaveLength(1);
  vi.stubGlobal("navigator", {
    locks: { request: () => Promise.reject(new Error("Web Locks denied")) },
  });
  await expect(device.prepareLogout(false, true)).rejects.toThrow(
    "Web Locks denied",
  );
});
