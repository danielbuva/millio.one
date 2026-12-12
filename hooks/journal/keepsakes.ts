"use client";

import { useConvex, usePaginatedQuery, useQuery } from "convex/react";
import { useEffect, useMemo, type RefObject } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { KeepsakePage } from "./context";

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
  page: KeepsakePage,
  entryId: string | null,
) {
  const client = useConvex();
  const focused = page === "entry" && entryId !== null;
  const bookmarked = useQuery(
    api.journal.bookmark,
    focused ? { expectedOwnerId, entryId } : "skip",
  );
  const saved = usePaginatedQuery(
    api.journal.bookmarks,
    page === "bookmarks" ? { expectedOwnerId } : "skip",
    { initialNumItems: 50 },
  );
  const letters = usePaginatedQuery(
    api.journal.letters,
    page === "letters" ? { expectedOwnerId } : "skip",
    { initialNumItems: 24 },
  );
  const { status, loadMore } = saved;
  // Only the collection needs all IDs for its total and its older-entry
  // prompt. While reading from the collection, reuse its live subscription.
  useEffect(() => {
    if (page === "bookmarks" && online && status === "CanLoadMore")
      loadMore(50);
  }, [online, page, status, loadMore]);

  // The server normally opens each letter on schedule. If its scheduled
  // job was lost in a restore, ask for repair once it appears overdue.
  const nextOpening = useMemo(
    () =>
      letters.results.reduce(
        (next, letter) =>
          letter.body === undefined ? Math.min(next, letter.opensAt) : next,
        Infinity,
      ),
    [letters.results],
  );
  useEffect(() => {
    if (!online || nextOpening === Infinity) return;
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
  }, [client, online, expectedOwnerId, nextOpening]);

  function requireConnection() {
    if (!online || !live.current)
      throw new Error("Reconnect to your journal and try again.");
  }

  return {
    bookmarks: focused && bookmarked ? [entryId] : saved.results,
    letters: letters.results,
    moreLetters: online && letters.status === "CanLoadMore",
    loadMoreLetters() {
      if (online && letters.status === "CanLoadMore") letters.loadMore(24);
    },
    // Keep the button and empty state pending until this view is known.
    // A skipped paginated query also reports LoadingFirstPage.
    keepsakesLoading:
      page === "letters"
        ? online && letters.isLoading
        : page === "bookmarks"
          ? (online || entryId !== null) && status !== "Exhausted"
          : bookmarked === undefined,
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
