import { expect, it } from "vitest";
import type { JournalEntry } from "@/convex/model";
import { demoEntries } from "@/lib/journal/demo";
import {
  readDemoSession,
  writeDemoSession,
  sessionKey,
  draftKey,
  type DemoState,
} from "@/lib/journal/demo-session";

const note: JournalEntry = {
  entryId: "draft",
  version: 0,
  occurredAt: 1700000000000,
  updatedAt: 1700000000000,
  timeZone: "America/Los_Angeles",
  title: "",
  kind: "note",
  body: "",
  answers: [],
};

function sample(size: number, length: number): DemoState {
  const entries = demoEntries(new Date("2026-12-11T18:00Z"));
  for (let i = entries.length; i < size; i++) {
    entries.push({
      ...note,
      entryId: `saved-${i}`,
      version: 1,
      body: "a".repeat(2000),
    });
  }
  return { entries, drafts: [{ ...note, body: "z".repeat(length) }] };
}

function store() {
  const values = new Map<string, string>();
  return {
    setItem(key: string, value: string) {
      values.set(key, value);
    },
    removeItem(key: string) {
      values.delete(key);
    },
    get snapshot() {
      return values.get(sessionKey) ?? "";
    },
    get pending() {
      return values.get(draftKey) ?? null;
    },
  };
}

it("keeps the autosave payload independent of journal history", () => {
  const sizes = [17, 500].map((count) => {
    const storage = store();
    const { entries, drafts } = sample(count, 16000);
    const base = writeDemoSession(storage, { entries, drafts: [] });
    const snapshot = storage.snapshot;
    writeDemoSession(storage, { ...base, drafts }, true);
    expect(storage.snapshot).toBe(snapshot);
    expect(readDemoSession(snapshot, storage.pending).drafts).toEqual(drafts);
    return storage.pending?.length;
  });
  expect(sizes[0]).toBeLessThan(16400);
  expect(sizes[1]).toBe(sizes[0]);
});

it("upgrades a legacy session on the first draft and never restores a completed draft", () => {
  const storage = store();
  const data = sample(17, 250);
  const legacy = readDemoSession(JSON.stringify(data));
  const upgraded = writeDemoSession(storage, legacy, true);
  expect(readDemoSession(storage.snapshot).drafts).toEqual(data.drafts);
  const drafts = [{ ...note, body: "another paragraph" }];
  const current = writeDemoSession(storage, { ...upgraded, drafts }, true);
  const stale = storage.pending;
  expect(readDemoSession(storage.snapshot, stale).drafts).toEqual(drafts);
  writeDemoSession(storage, { ...current, drafts: [] });
  expect(storage.pending).toBeNull();
  expect(readDemoSession(storage.snapshot, stale).drafts).toEqual([]);
});

it("preserves the last autosave after quota failures and rejects corrupt drafts", () => {
  const storage = store();
  const base = writeDemoSession(storage, sample(17, 250));
  const drafts = [{ ...note, body: "recover this" }];
  const current = writeDemoSession(storage, { ...base, drafts }, true);
  const blocked = {
    ...storage,
    setItem() {
      throw new Error("full");
    },
  };
  expect(() => writeDemoSession(blocked, { ...current, drafts: [] })).toThrow(
    "full",
  );
  expect(() =>
    writeDemoSession(blocked, { ...current, drafts: [note] }, true),
  ).toThrow("full");
  expect(readDemoSession(storage.snapshot, storage.pending).drafts).toEqual(
    drafts,
  );
  const bad = JSON.stringify({
    revision: current.revision,
    drafts: [{ ...note, timeZone: "bad zone" }],
  });
  expect(() => readDemoSession(storage.snapshot, bad)).toThrow();
});

// MILLIO_DEMO_BENCH=1 pnpm test tests/journal/demo-performance.test.ts --reporter=verbose --silent=false
function measure(label: string, work: () => number) {
  const samples: number[] = [];
  let result = 0;
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    result = work();
    if (i >= 5) samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  console.log(label, {
    result,
    median: samples[12],
    p90: samples[22],
    max: samples[24],
  });
}

it.runIf(process.env.MILLIO_DEMO_BENCH === "1")(
  "measures draft serialization and session recovery",
  () => {
    for (const [size, length] of [
      [17, 250],
      [500, 16000],
    ]) {
      const data = sample(size, length);
      const storage = store();
      const base = writeDemoSession(storage, {
        entries: data.entries,
        drafts: [],
      });
      const current = { ...base, drafts: data.drafts };
      measure(`old write ${size}/${length}`, () => {
        const old = JSON.stringify(data);
        storage.setItem("legacy", old);
        return old.length;
      });
      measure(`write ${size}/${length}`, () => {
        writeDemoSession(storage, current, true);
        return storage.pending?.length ?? 0;
      });
      measure(
        `recover ${size}/${length}`,
        () => readDemoSession(storage.snapshot, storage.pending).entries.length,
      );
      expect(
        readDemoSession(storage.snapshot, storage.pending).drafts[0].body,
      ).toHaveLength(length);
    }
  },
  30000,
);
