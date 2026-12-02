import type { JournalEntry } from "@/convex/model";
import { emptyState, type LocalState } from "./queue";

const NAME = "millio-private-journal-v1";
const STATES = "journal";
const CACHE = "recent";
export const changeChannel = "millio-device-events";

export type DeviceCleanupResult = "cleared" | "uncleared";

export class DeviceCleanupUnavailable extends Error {
  constructor() {
    super("This browser could not clear the journal stored on this device.");
    this.name = "DeviceCleanupUnavailable";
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STATES);
      request.result.createObjectStore(CACHE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Device storage is unavailable."));
    request.onblocked = () =>
      reject(new Error("Close other Millio tabs and retry."));
  });
}

async function transaction<T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction, done: (value: T) => void) => void,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let value: T;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () =>
        reject(new Error("Device storage could not complete the change."));
      tx.onerror = () =>
        reject(new Error("Device storage could not complete the change."));
      work(tx, (next) => {
        value = next;
      });
    });
  } finally {
    db.close();
  }
}

export async function readOwner(owner: string) {
  return transaction<{ state: LocalState | undefined; recent: JournalEntry[] }>(
    [STATES, CACHE],
    "readonly",
    (tx, done) => {
      const state = tx.objectStore(STATES).get(owner);
      const cache = tx.objectStore(CACHE).get(owner);
      cache.onsuccess = () =>
        done({ state: state.result, recent: cache.result ?? [] });
    },
  );
}

export function storeOwner(
  owner: string,
  change: (state: LocalState) => LocalState,
  initial?: LocalState,
) {
  return transaction<LocalState>([STATES], "readwrite", (tx, done) => {
    const store = tx.objectStore(STATES);
    const read = store.get(owner);
    read.onsuccess = () => {
      const previous: LocalState | undefined = read.result ?? initial;
      if (!previous) {
        tx.abort();
        return;
      }
      try {
        const next = change(previous);
        store.put(next, owner);
        done(next);
      } catch {
        tx.abort();
      }
    };
  });
}

// Keep at most one recent page. Search results and exports never populate this cache.
export function cacheRecent(owner: string, recent: JournalEntry[]) {
  return transaction<undefined>([STATES, CACHE], "readwrite", (tx, done) => {
    const flag = tx.objectStore(STATES).getKey(owner);
    flag.onsuccess = () => {
      if (flag.result !== undefined)
        tx.objectStore(CACHE).put(recent.slice(0, 24), owner);
      done(undefined);
    };
  });
}

export async function clearOwnerJournal(
  ownerId: string,
  discardPending = false,
  event: "clear" | "logout" = "logout",
) {
  let pending: boolean;
  try {
    pending = await transaction<boolean>(
      [STATES, CACHE],
      "readwrite",
      (tx, done) => {
        const store = tx.objectStore(STATES);
        const read = store.get(ownerId);
        read.onsuccess = () => {
          const state: LocalState | undefined = read.result;
          if (
            !discardPending &&
            state &&
            (state.drafts.length || state.queue.length)
          ) {
            // Finish a read-only decision in this transaction. An actual abort
            // signals a storage failure, distinct from finding unfinished work.
            done(true);
            return;
          }
          store.delete(ownerId);
          tx.objectStore(CACHE).delete(ownerId);
          done(false);
        };
      },
    );
  } catch {
    throw new DeviceCleanupUnavailable();
  }
  if (pending) throw new Error("Your device has unfinished journal changes.");
  broadcastOwner(ownerId, event);
}

export function broadcastOwner(
  ownerId: string,
  kind: "change" | "clear" | "logout",
) {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(changeChannel);
    try {
      channel.postMessage({ ownerId, kind });
    } finally {
      channel.close();
    }
  } catch {
    // Storage-restricted profiles may also disable cross-tab notifications.
    // The authenticated session still ends through the auth provider.
  }
}

export async function localPendingCount(owner: string) {
  const { state = emptyState() } = await readOwner(owner);
  return state.drafts.length + state.queue.length;
}
