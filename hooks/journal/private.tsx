"use client";

import { moodHistory } from "@/lib/journal/moods";
import { readExport } from "@/lib/journal/export";
import { checkContent } from "@/convex/journalRules";
import { useConvex, usePaginatedQuery, useQuery } from "convex/react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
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
import {
  type Journal,
  JournalContext,
  type KeepsakePage,
  type MoodPage,
} from "./context";
import { useKeepsakes } from "./keepsakes";
import { usePrivateOverview } from "./overview";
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
  const next = history.loadMore;
  const canLoadMore = online && history.status === "CanLoadMore";
  const loadMore = useCallback(() => {
    if (canLoadMore) next(PAGE);
  }, [canLoadMore, next]);
  const saveDraft = useCallback<Journal["saveDraft"]>(
    (entry, restored) =>
      device.update((current) =>
        updateDraft(current, device.writer, entry, restored),
      ),
    [device],
  );
  const [moodPage, setMoodsVisible] = useState<MoodPage>(false);
  const [keepsakePage, setKeepsakesVisible] = useState<KeepsakePage>(null);
  const showHistory = moodPage === "insights";
  const series = useQuery(
    api.journal.moods,
    showHistory ? { ...range, expectedOwnerId: ownerId } : "skip",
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
    Boolean(
      filter.text || filter.kind || history.status === "LoadingFirstPage",
    );
  const rows = cached ? recent : history.results;
  // Keep entry identity stable through unrelated bookmark, draft and clock
  // updates. Server full-text matches can stem words, so only filter local data.
  const entries = useMemo(() => {
    const keep = (entry: JournalEntry) =>
      matches(entry, filter.text, filter.kind);
    return overlay(cached ? rows.filter(keep) : rows, state.queue, keep);
  }, [cached, rows, filter, state.queue]);
  const [focusedId, focusEntry] = useState<string | null>(null);
  const visible = focusedId
    ? entries.find((entry) => entry.entryId === focusedId)
    : undefined;
  const pendingDelete =
    focusedId &&
    state.queue.some(
      (op) =>
        op.conflict === undefined &&
        op.request.entryId === focusedId &&
        op.request.change.type === "delete",
    );
  const validId = focusedId && /^[a-zA-Z0-9_-]{1,128}$/.test(focusedId);
  const detail = useQuery(
    api.journal.get,
    validId && online && !visible && !pendingDelete
      ? { entryId: focusedId, expectedOwnerId: ownerId }
      : "skip",
  );
  const focused = {
    id: focusedId,
    entry:
      !validId || pendingDelete
        ? null
        : (visible ??
          (online
            ? detail
            : (recent.find((entry) => entry.entryId === focusedId) ?? null))),
  };
  const drafts = useMemo(
    () => visibleDrafts(state, device.writer),
    [state, device.writer],
  );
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
          ? dropDraft(current, device.writer, entry, restored, type)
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

  const overview = usePrivateOverview(
    ownerId,
    range.to,
    online,
    moodPage === "mood",
    entries,
  );
  const keepsakes = useKeepsakes(
    ownerId,
    online,
    live,
    keepsakePage,
    validId ? focusedId : null,
  );
  const points = series?.points;
  // The live list remains available after a disconnect, even without device
  // storage. Filtered results are not a history, so fall back to recent then.
  const offlineRows = online
    ? undefined
    : filter.text || filter.kind
      ? recent
      : rows;
  // A cached subset must not masquerade as the full online chart while its
  // authoritative series is still on the way.
  const moods = useMemo(() => {
    if (!showHistory || (!points && !offlineRows)) return [];
    return moodHistory(points, offlineRows ?? [], state.queue, range);
  }, [showHistory, points, offlineRows, state.queue, range]);
  const journal: Journal = {
    ...overview,
    ...keepsakes,
    setKeepsakesVisible,
    mode: "private",
    entries,
    drafts,
    conflicts,
    durable,
    loading:
      !snapshot.ready || (online && history.status === "LoadingFirstPage"),
    loadingMore: online && history.status === "LoadingMore",
    more: canLoadMore,
    moods,
    moodsTruncated: !online || (series?.truncated ?? false),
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
    loadMore,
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
    saveDraft,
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
    focusEntry,
    focused,
    async exportJournal() {
      const local = device.getSnapshot().state;
      if (!online) throw new Error("Reconnect to export the complete journal.");
      if (local.queue.length || local.drafts.length)
        throw new Error(
          "Finish drafts and synchronize changes before exporting.",
        );
      return readExport(
        ownerId,
        {
          entries: (args) => client.query(api.journal.exportPage, args),
          bookmarks: (args) => client.query(api.journal.bookmarks, args),
          letters: (args) => client.query(api.journal.letters, args),
        },
        () => {
          const { queue, drafts } = device.getSnapshot().state;
          return live.current && !queue.length && !drafts.length;
        },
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
