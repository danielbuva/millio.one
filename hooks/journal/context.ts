"use client";

import { createContext, useContext } from "react";
import type { DeviceCleanupResult } from "@/lib/journal/storage";
import type { Letter } from "@/lib/journal/letters";
import type { MoodPoint } from "@/lib/journal/moods";
import type { EntryKind, JournalEntry } from "@/convex/model";

export type JournalStatus =
  | "loading"
  | "local"
  | "synced"
  | "pending"
  | "offline"
  | "syncing"
  | "error";

export type KeepsakePage = "letters" | "bookmarks" | "entry" | null;
export type MoodPage = "mood" | "insights" | false;

export interface Journal {
  mode: "private" | "demo";
  entries: JournalEntry[];
  drafts: JournalEntry[];
  setKeepsakesVisible?(page: KeepsakePage): void;
  bookmarks: string[];
  setBookmark(entryId: string, saved: boolean): Promise<void>;
  letters: Letter[];
  keepsakesLoading: boolean;
  moreLetters: boolean;
  loadMoreLetters(): void;
  sendLetter(body: string, opensAt: number): Promise<void>;
  removeLetter(id: string): Promise<void>;
  exportKeepsakes(): Promise<{ bookmarks: string[]; letters: Letter[] }>;
  hasDailyToday: boolean;
  hasNightlyToday: boolean;
  todayLoading: boolean;
  lifetimeMood: { count: number; mean: number | null } | undefined;
  moods: MoodPoint[];
  moodsTruncated: boolean;
  moodsLoading: boolean;
  setMoodsVisible(page: MoodPage): void;
  conflicts: {
    operationId: string;
    mine: JournalEntry;
    current: JournalEntry | null;
  }[];
  loading: boolean;
  loadingMore?: boolean;
  more: boolean;
  durable: boolean;
  pendingCount: number;
  status: JournalStatus;
  setFilter(text: string, kind?: EntryKind): void;
  loadMore(): void;
  retry(): void;
  focusEntry(id: string | null): void;
  focused: { id: string | null; entry: JournalEntry | null | undefined };
  save(entry: JournalEntry, restored?: JournalEntry): Promise<void>;
  remove(entry: JournalEntry): Promise<void>;
  saveDraft(entry: JournalEntry, restored?: JournalEntry): Promise<void>;
  discardDraft(entryId: string, restored?: JournalEntry): Promise<void>;
  resolve(operationId: string, choice: "copy" | "remote"): Promise<void>;
  setDurable(enabled: boolean): Promise<void>;
  prepareLogout(
    discardPending?: boolean,
    allowUnclearedStorage?: boolean,
  ): Promise<DeviceCleanupResult>;
  exportEntries(): Promise<JournalEntry[]>;
}

export const JournalContext = createContext<Journal | null>(null);
export function useJournal(): Journal {
  const journal = useContext(JournalContext);
  if (!journal) throw new Error("Open the journal to continue.");
  return journal;
}
