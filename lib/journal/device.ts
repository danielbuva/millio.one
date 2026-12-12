import { withClosedEditors } from "./editor-lock";
import type { JournalEntry } from "@/convex/model";
import { emptyState, type LocalState } from "./queue";
import {
  broadcastOwner,
  cacheRecent,
  changeChannel,
  clearOwnerJournal,
  DeviceCleanupUnavailable,
  type DeviceCleanupResult,
  readOwner,
  storeOwner,
} from "./storage";

interface Snapshot {
  ready: boolean;
  durable: boolean;
  failed: boolean;
  state: LocalState;
  recent: JournalEntry[];
}
const fresh = (): Snapshot => ({
  ready: false,
  durable: false,
  failed: false,
  state: emptyState(),
  recent: [],
});

function mergeLocal(memory: LocalState, disk: LocalState): LocalState {
  return {
    drafts: [
      ...memory.drafts,
      ...disk.drafts.filter(
        (d) =>
          !memory.drafts.some(
            (m) => d.writer === m.writer && d.entry.entryId === m.entry.entryId,
          ),
      ),
    ],
    queue: [
      ...disk.queue,
      ...memory.queue.filter(
        (q) =>
          !disk.queue.some(
            (m) => q.request.operationId === m.request.operationId,
          ),
      ),
    ],
  };
}

export class JournalDevice {
  private snapshot = fresh();
  private listeners = new Set<() => void>();
  private tail: Promise<unknown> = Promise.resolve();
  private readonly owner: string;
  readonly writer: string;

  constructor(owner: string, writer: string) {
    this.owner = owner;
    this.writer = writer;
  }

  getSnapshot = () => this.snapshot;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private set(patch: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const fn of this.listeners) fn();
  }

  // Preserve input order even while earlier disk operations are outstanding.
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const task = this.tail.then(work);
    this.tail = task.catch(() => this.set({ failed: true }));
    return task;
  }

  refresh = () =>
    this.serial(async () => {
      try {
        const { state, recent } = await readOwner(this.owner);
        if (state) {
          const old = this.snapshot;
          // A second tab may have just enabled storage. Adopt its preference
          // without dropping drafts already open in this tab's memory.
          const merged =
            !old.durable && (old.state.drafts.length || old.state.queue.length)
              ? await storeOwner(this.owner, (disk) =>
                  mergeLocal(old.state, disk),
                )
              : state;
          this.set({
            ready: true,
            durable: true,
            failed: false,
            state: merged,
            recent,
          });
        } else if (this.snapshot.durable) this.set({ ...fresh(), ready: true });
        else this.set({ ready: true });
      } catch {
        this.set({ ready: true, failed: true });
      }
    });

  listen() {
    if (typeof BroadcastChannel === "undefined") return () => {};
    const channel = new BroadcastChannel(changeChannel);
    channel.onmessage = (message: MessageEvent<unknown>) => {
      const data = message.data;
      if (
        typeof data !== "object" ||
        data === null ||
        !("ownerId" in data) ||
        data.ownerId !== this.owner
      )
        return;
      if ("kind" in data && data.kind === "logout") {
        this.serial(async () => this.clearMemory()).catch(() =>
          this.set({ failed: true }),
        );
      } else this.refresh().catch(() => this.set({ failed: true }));
    };
    return () => channel.close();
  }

  update = (fn: (state: LocalState) => LocalState) =>
    this.serial(async () => {
      if (!this.snapshot.ready)
        throw new Error("Your journal is still opening.");
      if (this.snapshot.durable) {
        const state = await storeOwner(this.owner, fn);
        this.set({ state, failed: false });
        broadcastOwner(this.owner, "change");
      } else this.set({ state: fn(this.snapshot.state) });
    });

  setDurable = (enabled: boolean) =>
    this.serial(async () => {
      if (enabled === this.snapshot.durable) return;
      const { state } = this.snapshot;
      if (enabled) {
        const merged = await storeOwner(
          this.owner,
          (disk) => mergeLocal(state, disk),
          emptyState(),
        );
        this.set({ durable: true, failed: false, state: merged });
        broadcastOwner(this.owner, "change");
      } else {
        await clearOwnerJournal(this.owner, false, "clear");
        this.set({ durable: false, recent: [], failed: false });
      }
    });

  cache = (entries: JournalEntry[]) =>
    this.serial(async () => {
      if (!this.snapshot.durable) return;
      // Loading older pages keeps the recent Convex rows intact. Compare
      // immutable rows inside the serial queue so an intervening edit, purge
      // or cross-tab refresh can never be skipped based on an old snapshot.
      const previous = this.snapshot.recent;
      if (
        previous.length === Math.min(entries.length, 24) &&
        previous.every((row, i) => row === entries[i])
      )
        return;
      const recent = entries.slice(0, 24);
      await cacheRecent(this.owner, recent);
      this.set({ recent });
    });

  clearMemory() {
    this.set({ ...fresh(), ready: true });
  }

  prepareLogout = (discardPending = false, allowUnclearedStorage = false) =>
    this.serial(async () => {
      const { state } = this.snapshot;
      if (!discardPending && (state.drafts.length || state.queue.length)) {
        throw new Error("Your device has unfinished journal changes.");
      }
      // Recheck disk even in memory mode: a sibling tab might have enabled
      // persistence before this tab received the preference change.
      const result = await withClosedEditors<DeviceCleanupResult>(
        this.owner,
        discardPending,
        async () => {
          try {
            await clearOwnerJournal(this.owner, discardPending);
            return "cleared";
          } catch (error) {
            if (
              !(error instanceof DeviceCleanupUnavailable) ||
              !allowUnclearedStorage
            )
              throw error;
            // Explicitly confirmed logout can release this account's in-memory
            // buffers while the browser's inaccessible disk copy remains.
            broadcastOwner(this.owner, "logout");
            return "uncleared";
          }
        },
      );
      this.set({ ...fresh(), ready: true });
      return result;
    });
}

// sessionStorage is cloned when a tab is duplicated. Each open document gets
// its own writer so two editable buffers cannot overwrite each other's draft.
export function writerId(): string {
  return crypto.randomUUID();
}
