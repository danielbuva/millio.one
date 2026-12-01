"use client";

import { readExport } from "@/lib/journal/export";
import { checkContent } from "@/convex/journalRules";
import { useConvex, usePaginatedQuery, useQuery } from "convex/react";
import { type ReactNode, useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { EntryKind, JournalEntry } from "@/convex/model";
import { useDeviceSession } from "./device-session";
import {
  acknowledge,
  dropDraft,
  enqueue,
  matches,
  overlay,
  pendingWrite,
  resolveConflict,
  updateDraft,
  visibleDrafts,
} from "@/lib/journal/queue";
import { type Journal, JournalContext } from "./context";
import { useSynchronization } from "./synchronization";

const PAGE = 24;
const OPTIONS = { initialNumItems: PAGE };

export function PrivateJournalProvider({
  ownerId,
  children,
}: {
  ownerId: string;
  children: ReactNode;
}) {
  return (
    <PrivateSession key={ownerId} ownerId={ownerId}>
      {children}
    </PrivateSession>
  );
}

function PrivateSession({
  ownerId,
  children,
}: {
  ownerId: string;
  children: ReactNode;
}) {
  const { device, snapshot, range, online, live } = useDeviceSession(ownerId);
  const { state, durable, recent } = snapshot;
  const client = useConvex();
  const [filter, setFilter] = useState<{ text: string; kind?: EntryKind }>({
    text: "",
  });
  const kind = filter.kind ? { kind: filter.kind } : {};
  const listing = usePaginatedQuery(
    api.journal.list,
    filter.text ? "skip" : { ...kind, expectedOwnerId: ownerId },
    OPTIONS,
  );
  const searching = usePaginatedQuery(
    api.journal.search,
    filter.text
      ? { text: filter.text, ...kind, expectedOwnerId: ownerId }
      : "skip",
    OPTIONS,
  );
  const history = filter.text ? searching : listing;
  const [moodsVisible, setMoodsVisible] = useState(false);
  const series = useQuery(
    api.journal.moods,
    moodsVisible ? { ...range, expectedOwnerId: ownerId } : "skip",
  );
  const sync = useSynchronization(
    ownerId,
    device,
    state,
    online && snapshot.ready,
  );
  useEffect(() => {
    if (
      durable &&
      online &&
      !filter.text &&
      !filter.kind &&
      listing.status !== "LoadingFirstPage"
    ) {
      device.cache(listing.results).catch(() => {});
    }
  }, [
    device,
    durable,
    online,
    filter.text,
    filter.kind,
    listing.results,
    listing.status,
  ]);

  const cached =
    !online &&
    (filter.text || filter.kind || history.status === "LoadingFirstPage");
  const rows = cached
    ? recent.filter((e) => matches(e, filter.text, filter.kind))
    : history.results;
  // Convex full-text search may stem words, so only apply the local text filter
  // to optimistic writes. The server's matching rows stay authoritative.
  const pending = state.queue.filter(
    (op) =>
      op.request.change.type === "delete" ||
      matches(op.mine, filter.text, filter.kind),
  );
  const entries = overlay(rows, pending);
  const drafts = visibleDrafts(state, device.writer);
  const conflicts = state.queue.flatMap((op) =>
    op.conflict === undefined
      ? []
      : [
          {
            operationId: op.request.operationId,
            mine: op.mine,
            current: op.conflict,
          },
        ],
  );

  async function submit(
    entry: JournalEntry,
    type: "put" | "delete",
    restored?: JournalEntry,
  ) {
    if (!online && !device.getSnapshot().durable)
      throw new Error("Enable device storage to keep this change offline.");
    const op = pendingWrite(entry, type);
    if (op.request.change.type === "put") checkContent(op.request.change.entry);
    if (!device.getSnapshot().durable) {
      // Without trusted storage, wait for actual cloud acceptance. The page
      // stays editable on errors and its memory draft remains intact.
      const result = await client.mutation(api.journal.write, {
        ...op.request,
        expectedOwnerId: ownerId,
      });
      if (!live.current) throw new Error("Reopen your journal to continue.");
      await device.update((current) =>
        result.status === "saved"
          ? dropDraft(current, device.writer, entry, restored)
          : acknowledge(
              enqueue(current, device.writer, op, restored),
              op.request.operationId,
              result,
            ),
      );
      return;
    }
    await device.update((current) =>
      enqueue(current, device.writer, op, restored),
    );
  }

  const journal: Journal = {
    mode: "private",
    entries,
    drafts,
    conflicts,
    durable,
    loading:
      !snapshot.ready || (online && history.status === "LoadingFirstPage"),
    more: online && history.status === "CanLoadMore",
    moods:
      series?.points ??
      recent.flatMap((e) =>
        e.mood === undefined || e.occurredAt < range.from
          ? []
          : [
              {
                entryId: e.entryId,
                timeZone: e.timeZone,
                occurredAt: e.occurredAt,
                mood: e.mood,
              },
            ],
      ),
    moodsTruncated: series?.truncated ?? !online,
    moodsLoading: online && series === undefined,
    setMoodsVisible,
    pendingCount: state.queue.length,
    status: !snapshot.ready
      ? "loading"
      : snapshot.failed || sync.failed
        ? "error"
        : !online
          ? "offline"
          : sync.syncing
            ? "syncing"
            : state.queue.length
              ? "pending"
              : "synced",
    loadMore() {
      if (history.status === "CanLoadMore") history.loadMore(PAGE);
    },
    setFilter(text, selected) {
      const trimmed = text
        .trim()
        .slice(0, 128)
        .split(/\s+/)
        .slice(0, 16)
        .join(" ");
      setFilter((old) =>
        old.text === trimmed && old.kind === selected
          ? old
          : { text: trimmed, kind: selected },
      );
    },
    retry() {
      device
        .refresh()
        .then(sync.retry)
        .catch(() => {});
    },
    save(entry, restored) {
      return submit(entry, "put", restored);
    },
    remove(entry) {
      return submit(entry, "delete");
    },
    saveDraft(entry, restored) {
      return device.update((current) =>
        updateDraft(current, device.writer, entry, restored),
      );
    },
    discardDraft(id, restored) {
      return device.update((current) => {
        const entry = visibleDrafts(current, device.writer).find(
          (e) => e.entryId === id,
        );
        return entry
          ? dropDraft(current, device.writer, entry, restored)
          : current;
      });
    },
    async resolve(id, choice) {
      const copyId = choice === "copy" ? crypto.randomUUID() : undefined;
      await device.update((current) => resolveConflict(current, id, copyId));
    },
    async getEntry(entryId) {
      const active = device.getSnapshot();
      const pendingForId = active.state.queue.filter(
        (op) => op.request.entryId === entryId && op.conflict === undefined,
      );
      if (pendingForId.length) return overlay([], pendingForId)[0] ?? null;
      if (!online)
        return (
          [...rows, ...active.recent].find((e) => e.entryId === entryId) ?? null
        );
      const entry = await client.query(api.journal.get, {
        entryId,
        expectedOwnerId: ownerId,
      });
      if (!live.current) throw new Error("Reopen this entry in your journal.");
      return entry;
    },
    async exportEntries() {
      const local = device.getSnapshot().state;
      if (!online) throw new Error("Reconnect to export the complete journal.");
      if (local.queue.length || local.drafts.length)
        throw new Error(
          "Finish drafts and synchronize changes before exporting.",
        );
      return readExport(
        ownerId,
        (args) => client.query(api.journal.exportPage, args),
        () => live.current,
      );
    },
    setDurable: device.setDurable,
    prepareLogout: device.prepareLogout,
  };
  return (
    <JournalContext.Provider value={journal}>
      {children}
    </JournalContext.Provider>
  );
}
