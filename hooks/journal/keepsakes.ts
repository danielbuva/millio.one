"use client";

import { useConvex, usePaginatedQuery } from "convex/react";
import { useEffect, type RefObject } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

async function readPages<T>(
  read: (paginationOpts: {
    cursor: string | null;
    numItems: number;
  }) => Promise<{
    page: T[];
    isDone: boolean;
    continueCursor: string;
  }>,
  check: () => void,
) {
  const result: T[] = [];
  let cursor: string | null = null;
  for (;;) {
    check();
    const batch = await read({ cursor, numItems: 50 });
    check();
    result.push(...batch.page);
    if (batch.isDone) return result;
    cursor = batch.continueCursor;
  }
}

export function useKeepsakes(
  expectedOwnerId: string,
  online: boolean,
  live: RefObject<boolean>,
) {
  const client = useConvex();
  const saved = usePaginatedQuery(
    api.journal.bookmarks,
    { expectedOwnerId },
    { initialNumItems: 50 },
  );
  const letters = usePaginatedQuery(
    api.journal.letters,
    { expectedOwnerId },
    { initialNumItems: 24 },
  );
  const { status, loadMore } = saved;
  // Only IDs are needed to mark saved entries in any journal view.
  useEffect(() => {
    if (online && status === "CanLoadMore") loadMore(50);
  }, [online, status, loadMore]);

  // The server normally opens each letter on schedule. If its scheduled
  // job was lost in a restore, ask for repair once it appears overdue.
  const sealed = letters.results.filter((letter) => letter.body === undefined);
  const nextOpening = sealed.reduce(
    (next, letter) => Math.min(next, letter.opensAt),
    Infinity,
  );
  const sealedCount = sealed.length;
  useEffect(() => {
    if (!online || !sealedCount) return;
    let timer: ReturnType<typeof setTimeout>;
    let active = true;
    function repair() {
      const delay = nextOpening + 5000 - Date.now();
      if (delay > 0) {
        timer = setTimeout(repair, Math.min(delay, 2_147_483_647));
        return;
      }
      client
        .mutation(api.journal.openOverdue, { expectedOwnerId })
        .then((full) => {
          if (full && active) repair();
        })
        .catch(() => {});
    }
    repair();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [client, online, expectedOwnerId, nextOpening, sealedCount]);

  function requireConnection() {
    if (!online || !live.current)
      throw new Error("Reconnect to your journal and try again.");
  }

  return {
    bookmarks: saved.results,
    letters: letters.results,
    moreLetters: online && letters.status === "CanLoadMore",
    loadMoreLetters() {
      if (online && letters.status === "CanLoadMore") letters.loadMore(24);
    },
    keepsakesLoading: online && (status !== "Exhausted" || letters.isLoading),
    async setBookmark(entryId: string, saved: boolean) {
      requireConnection();
      await client.mutation(api.journal.setBookmark, {
        expectedOwnerId,
        entryId,
        saved,
      });
    },
    async sendLetter(body: string, opensAt: number) {
      requireConnection();
      await client.mutation(api.journal.sendLetter, {
        expectedOwnerId,
        body,
        opensAt,
      });
    },
    async removeLetter(id: string) {
      requireConnection();
      await client.mutation(api.journal.removeLetter, {
        expectedOwnerId,
        id: id as Id<"letters">,
      });
    },
    async exportKeepsakes() {
      const [bookmarks, letters] = await Promise.all([
        readPages(
          (paginationOpts) =>
            client.query(api.journal.bookmarks, {
              expectedOwnerId,
              paginationOpts,
            }),
          requireConnection,
        ),
        readPages(
          (paginationOpts) =>
            client.query(api.journal.letters, {
              expectedOwnerId,
              paginationOpts,
            }),
          requireConnection,
        ),
      ]);
      return { bookmarks, letters };
    },
  };
}
