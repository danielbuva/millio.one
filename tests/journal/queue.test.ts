import { describe, expect, it } from "vitest";
import { demoEntries } from "@/lib/journal/demo";
import {
  acknowledge,
  emptyState,
  enqueue,
  matches,
  nextWrite,
  overlay,
  pendingWrite,
  resolveConflict,
  updateDraft,
  visibleDrafts,
} from "@/lib/journal/queue";

const [entry, other] = demoEntries(new Date("2024-03-10T10:15:00Z"));
describe("versioned local journal", () => {
  it("keeps a tab's unsaved draft while another tab commits independent text", () => {
    const a = updateDraft(emptyState(), "window-a", {
      ...entry,
      body: "first attempt",
    });
    const b = updateDraft(a, "window-b", { ...entry, body: "another thought" });
    const saved = enqueue(
      b,
      "window-b",
      pendingWrite(b.drafts[0].entry, "put"),
    );
    expect(visibleDrafts(saved, "window-a")[0].body).toBe("first attempt");
    expect(saved.queue[0].request.baseVersion).toBe(entry.version);
  });

  it("claims a recovered draft and leaves a concurrently diverged version intact", () => {
    const old = updateDraft(emptyState(), "closed-tab", entry);
    const mine = { ...entry, body: "restored and edited" };
    const claimed = updateDraft(old, "new-tab", mine, entry);
    expect(claimed.drafts.map((d) => d.writer)).toEqual(["new-tab"]);
    const other = updateDraft(
      claimed,
      "other-tab",
      { ...entry, body: "another thought" },
      entry,
    );
    expect(other.drafts).toHaveLength(2);
    expect(
      enqueue(other, "new-tab", pendingWrite(mine, "put"), entry).drafts[0]
        .entry.body,
    ).toBe("another thought");
  });

  it("keeps the exact operation ID across restarts and repeated receipts", () => {
    const op = pendingWrite(entry, "put");
    const queued = enqueue(emptyState(), "editor", op);
    const recovered = structuredClone(queued);
    expect(nextWrite(recovered)).toEqual(op);
    const result = { status: "saved", version: 2 } as const;
    const ack = acknowledge(recovered, op.request.operationId, result);
    expect(acknowledge(ack, op.request.operationId, result).queue).toHaveLength(
      0,
    );
  });

  it("preserves all dependent edits after conflict and continues syncing other entries", () => {
    const first = pendingWrite(entry, "put");
    const latest = pendingWrite(
      { ...entry, body: "later edit", version: 2 },
      "put",
    );
    const independent = pendingWrite(other, "put");
    const ops = { drafts: [], queue: [first, latest, independent] };
    const remote = { ...entry, body: "on another device", version: 2 };
    const failed = acknowledge(ops, first.request.operationId, {
      status: "conflict",
      current: remote,
    });
    expect(nextWrite(failed)).toBe(independent);
    expect(
      overlay([remote], failed.queue).find((e) => e.entryId === entry.entryId)
        ?.body,
    ).toBe(remote.body);
    const accepted = resolveConflict(failed, first.request.operationId);
    const copied = resolveConflict(
      accepted,
      latest.request.operationId,
      "fresh-entry",
    );
    expect(copied.queue.at(-1)?.mine).toMatchObject({
      entryId: "fresh-entry",
      version: 0,
      body: "later edit",
    });
    expect(
      copied.queue.some((op) => op.request.entryId === entry.entryId),
    ).toBe(false);
  });

  it("preserves the original text when deletion conflicts with a remote deletion", () => {
    const op = pendingWrite(entry, "delete");
    const state = acknowledge(
      { drafts: [], queue: [op] },
      op.request.operationId,
      { status: "conflict", current: null },
    );
    const resolved = resolveConflict(
      state,
      op.request.operationId,
      "recovered-copy",
    );
    expect(resolved.queue[0].request.change).toMatchObject({
      type: "put",
      entry: { body: entry.body },
    });
  });

  it("filters local entries and includes original prompt responses", () => {
    expect(matches(entry, "before inbox", "daily")).toBe(true);
    expect(matches(entry, "before inbox", "mood")).toBe(false);
    const removed = overlay([entry], [pendingWrite(entry, "delete")]);
    expect(removed).toEqual([]);
  });
});

it("removes a renamed item that no longer matches the active search", () => {
  const changed = { ...entry, title: "A new page", body: "", answers: [] };
  expect(
    overlay([entry], [pendingWrite(changed, "put")], (e) =>
      matches(e, "inbox"),
    ),
  ).toEqual([]);
});

it("reuses date-ordered history without pending edits and still sorts ties and searches", () => {
  const ordered = [
    { ...entry, occurredAt: 3, entryId: "a" },
    { ...entry, occurredAt: 3, entryId: "b" },
    { ...other, occurredAt: 1, entryId: "c" },
  ];
  expect(overlay(ordered, [])).toBe(ordered);
  expect(overlay([...ordered].reverse(), [])).toEqual(ordered);
  const removed = overlay(ordered, [pendingWrite(ordered[0], "delete")]);
  expect(removed).toEqual(ordered.slice(1));
  expect(ordered).toHaveLength(3);
});

it("does not scan the body or answers for an empty search", () => {
  const row = {
    ...entry,
    get body(): string {
      throw new Error("unexpected search");
    },
  };
  expect(matches(row, "", "daily")).toBe(true);
  expect(matches(row, "   ")).toBe(true);
  expect(matches(row, "", "mood")).toBe(false);
});
