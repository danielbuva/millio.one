"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "@/convex/_generated/api";
import type { JournalEntry } from "@/convex/model";
import { dayWindow, inWindow } from "@/lib/journal/calendar";

export function usePrivateOverview(
  ownerId: string,
  nextMidnight: number,
  online: boolean,
  moodsVisible: boolean,
  entries: JournalEntry[],
) {
  const today = dayWindow(new Date(nextMidnight - 1));
  const live = useQuery(
    api.journal.reflectionsOnDay,
    online ? { ...today, expectedOwnerId: ownerId } : "skip",
  );
  const total = useQuery(
    api.moodStats.lifetime,
    moodsVisible ? { expectedOwnerId: ownerId } : "skip",
  );
  const ensure = useMutation(api.moodStats.ensure);
  useEffect(() => {
    if (online && total?.status === "uninitialized") {
      // Journaling remains usable when the connection drops mid-initialization.
      // Reconnection triggers a new attempt.
      ensure({ expectedOwnerId: ownerId }).catch(() => {});
    }
  }, [ensure, ownerId, online, total?.status]);
  return {
    hasDailyToday:
      !!live?.daily || entries.some((e) => inWindow(e, "daily", today)),
    hasNightlyToday:
      !!live?.nightly || entries.some((e) => inWindow(e, "nightly", today)),
    todayLoading: online && live === undefined,
    lifetimeMood:
      total?.status === "ready"
        ? { count: total.count, mean: total.mean }
        : undefined,
  };
}
