"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { EntryKind, JournalEntry } from "@/convex/model";
import { dayWindow, inWindow, moodWindow } from "@/lib/journal/calendar";
import { demoEntries } from "@/lib/journal/demo";
import {
  draftKey,
  readDemoSession,
  sessionKey,
  writeDemoSession,
  type DemoState,
} from "@/lib/journal/demo-session";
import { validLetter } from "@/lib/journal/letters";
import { validContent } from "@/lib/journal/content";
import { contentOf, matches, matchesSavedDraft } from "@/lib/journal/queue";
import { type Journal, JournalContext } from "./context";

const blank: DemoState = { entries: [], drafts: [] };
const noBookmarks: string[] = [];
const noConflicts: Journal["conflicts"] = [];

const showDemoMoods = () => {};

function replace(rows: JournalEntry[], entry: JournalEntry) {
  return [entry, ...rows.filter((e) => e.entryId !== entry.entryId)];
}

function overview(
  entries: JournalEntry[],
  today: ReturnType<typeof dayWindow>,
) {
  const { from, to } = moodWindow(new Date(today.to - 1));
  const moods: Journal["moods"] = [];
  let count = 0;
  let sum = 0;
  let hasDailyToday = false;
  let hasNightlyToday = false;
  for (const entry of entries) {
    hasDailyToday ||= inWindow(entry, "daily", today);
    hasNightlyToday ||= inWindow(entry, "nightly", today);
    if (entry.mood === undefined) continue;
    count++;
    sum += entry.mood - 1;
    const { entryId, timeZone, occurredAt, mood } = entry;
    if (occurredAt >= from && occurredAt < to)
      moods.push({ entryId, timeZone, occurredAt, mood });
  }
  moods.sort((a, b) => a.occurredAt - b.occurredAt);
  return {
    hasDailyToday,
    hasNightlyToday,
    lifetimeMood: { count, mean: count ? sum / count : null },
    moods,
  };
}

export function DemoJournalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(blank);
  const current = useRef(blank);
  const [focusedId, focusEntry] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [unreadable, setUnreadable] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<{ text: string; kind?: EntryKind }>({
    text: "",
  });
  const [limit, setLimit] = useState(24);

  useEffect(() => {
    let saved: string | null = null;
    let pending: string | null = null;
    try {
      saved = sessionStorage.getItem(sessionKey);
      if (saved === null) {
        current.current = writeDemoSession(sessionStorage, {
          entries: demoEntries(new Date()),
          drafts: [],
        });
      } else {
        pending = sessionStorage.getItem(draftKey);
        current.current = readDemoSession(saved, pending);
      }
    } catch {
      if (saved !== null)
        setUnreadable(pending === null ? saved : [saved, pending].join("\n"));
      else current.current = { entries: demoEntries(new Date()), drafts: [] };
      setFailed(true);
    }
    setState(current.current);
    setReady(true);
  }, []);

  const change = useCallback((next: DemoState, autosave = false) => {
    try {
      current.current = writeDemoSession(sessionStorage, next, autosave);
      setFailed(false);
    } catch {
      setFailed(true);
      throw new Error(
        "Your browser could not save this demo. Keep this page open and free some device space.",
      );
    }
    setState(current.current);
  }, []);
  const saveDraft = useCallback(
    async (entry: JournalEntry) => {
      change(
        {
          ...current.current,
          drafts: replace(current.current.drafts, entry),
        },
        true,
      );
    },
    [change],
  );
  function withoutDraft(id: string) {
    return current.current.drafts.filter((d) => d.entryId !== id);
  }
  const filtered = useMemo(() => {
    const text = filter.text.trim();
    const rows = text
      ? state.entries.filter((e) => matches(e, text, filter.kind))
      : filter.kind
        ? state.entries.filter((e) => e.kind === filter.kind)
        : [...state.entries];
    return rows.sort((a, b) => b.occurredAt - a.occurredAt);
  }, [state.entries, filter]);
  const entries = useMemo(() => filtered.slice(0, limit), [filtered, limit]);
  // Keep the demo's sealed letters in this tab, and reveal them even if the
  // journal stays open across the selected date.
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const next = state.letters?.reduce(
      (time, letter) =>
        letter.opensAt > clock ? Math.min(time, letter.opensAt) : time,
      Infinity,
    );
    if (next === undefined || next === Infinity) return;
    const refresh = () => setClock(Date.now());
    const timer = setTimeout(
      refresh,
      Math.min(next - Date.now(), 2_147_483_647),
    );
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [state.letters, clock]);
  const letters = useMemo(
    () =>
      (state.letters ?? []).map(({ id, createdAt, opensAt, body }) =>
        clock < opensAt
          ? { id, createdAt, opensAt }
          : { id, createdAt, opensAt, body },
      ),
    [state.letters, clock],
  );
  const [today, setToday] = useState(() => dayWindow(new Date()));
  useEffect(() => {
    function refresh() {
      const next = dayWindow(new Date());
      setToday((old) => (old.from === next.from ? old : next));
    }
    const timer = setTimeout(refresh, Math.max(1, today.to - Date.now()));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [today.to]);
  const summary = useMemo(
    () => overview(state.entries, today),
    [state.entries, today],
  );
  const focused = useMemo(
    () => ({
      id: focusedId,
      entry: !ready
        ? undefined
        : focusedId === null
          ? null
          : (state.entries.find((e) => e.entryId === focusedId) ?? null),
    }),
    [state.entries, focusedId, ready],
  );
  const journal: Journal = {
    mode: "demo",
    bookmarks: state.bookmarks ?? noBookmarks,
    async setBookmark(entryId, saved) {
      const before = current.current;
      if (!before.entries.some((entry) => entry.entryId === entryId))
        throw new Error("Reopen the entry to bookmark it.");
      const ids = (before.bookmarks ?? []).filter((id) => id !== entryId);
      change({ ...before, bookmarks: saved ? [entryId, ...ids] : ids });
    },
    letters,
    keepsakesLoading: !ready,
    moreLetters: false,
    loadMoreLetters() {},
    async sendLetter(body, opensAt) {
      const createdAt = Date.now();
      if (!validLetter(body, opensAt, createdAt))
        throw new Error("Write a letter and choose a future date.");
      const letter = { id: crypto.randomUUID(), createdAt, opensAt, body };
      change({
        ...current.current,
        letters: [letter, ...(current.current.letters ?? [])],
      });
    },
    async removeLetter(id) {
      change({
        ...current.current,
        letters: current.current.letters?.filter((letter) => letter.id !== id),
      });
    },
    async exportKeepsakes() {
      return { bookmarks: state.bookmarks ?? [], letters };
    },
    hasDailyToday: summary.hasDailyToday,
    hasNightlyToday: summary.hasNightlyToday,
    todayLoading: !ready,
    lifetimeMood: ready ? summary.lifetimeMood : undefined,
    entries,
    drafts: state.drafts,
    loading: !ready,
    more: filtered.length > limit,
    durable: true,
    conflicts: noConflicts,
    moods: summary.moods,
    moodsTruncated: false,
    moodsLoading: !ready,
    setMoodsVisible: showDemoMoods,
    pendingCount: 0,
    status: failed ? "error" : ready ? "local" : "loading",
    loadMore() {
      setLimit((n) => n + 24);
    },
    setFilter(text, kind) {
      setFilter((old) =>
        old.text === text && old.kind === kind ? old : { text, kind },
      );
      setLimit(24);
    },
    async save(entry) {
      if (!validContent(contentOf(entry))) throw new Error("INVALID_ENTRY");
      const prior = current.current.entries.find(
        (e) => e.entryId === entry.entryId,
      );
      if ((prior?.version ?? 0) !== entry.version)
        throw new Error(
          "This entry changed. Keep your draft and reopen the latest version.",
        );
      change({
        ...current.current,
        entries: replace(current.current.entries, {
          ...entry,
          version: entry.version + 1,
          updatedAt: Date.now(),
        }),
        drafts: current.current.drafts.filter(
          (d) => !matchesSavedDraft(d, entry),
        ),
      });
    },
    async remove(entry) {
      change({
        ...current.current,
        bookmarks: current.current.bookmarks?.filter(
          (id) => id !== entry.entryId,
        ),
        entries: current.current.entries.filter(
          (e) => e.entryId !== entry.entryId,
        ),
        drafts: withoutDraft(entry.entryId),
      });
    },
    saveDraft,
    async discardDraft(id) {
      change({ ...current.current, drafts: withoutDraft(id) });
    },
    focusEntry,
    focused,
    async exportEntries() {
      return [...current.current.entries];
    },
    retry() {
      try {
        change(current.current);
      } catch {
        setFailed(true);
      }
    },
    async resolve() {},
    async setDurable() {},
    async prepareLogout() {
      return "cleared";
    },
  };
  if (unreadable !== null)
    return (
      <main className="account-main">
        <h1>This demo session could not be opened.</h1>
        <p>
          You can download the saved session text and open a fresh sample
          journal in a new tab.
        </p>
        <button
          type="button"
          className="account-secondary"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([unreadable], { type: "text/plain" }),
            );
            const link = document.createElement("a");
            link.href = url;
            link.download = "millio-demo-session.txt";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          Download session text
        </button>
        <a href="/demo" target="_blank" rel="noopener noreferrer">
          Open a fresh demo
        </a>
      </main>
    );
  return (
    <JournalContext.Provider value={journal}>
      {children}
    </JournalContext.Provider>
  );
}
