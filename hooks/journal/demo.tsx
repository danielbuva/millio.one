"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import type { EntryKind, JournalEntry } from "@/convex/model";
import { moodWindow } from "@/lib/journal/calendar";
import { demoEntries } from "@/lib/journal/demo";
import { matches } from "@/lib/journal/queue";
import { type Journal, JournalContext } from "./context";

type DemoState = { entries: JournalEntry[]; drafts: JournalEntry[] };
const key = "millio.demo.tab.v1";
const blank: DemoState = { entries: [], drafts: [] };

function validList(value: unknown): value is JournalEntry[] {
  return (
    Array.isArray(value) &&
    value.every((item: unknown) => {
      if (typeof item !== "object" || item === null) return false;
      return (
        "entryId" in item &&
        typeof item.entryId === "string" &&
        "title" in item &&
        typeof item.title === "string" &&
        "body" in item &&
        typeof item.body === "string" &&
        "occurredAt" in item &&
        typeof item.occurredAt === "number" &&
        "kind" in item &&
        ["mood", "daily", "nightly", "breathing"].includes(String(item.kind)) &&
        "answers" in item &&
        Array.isArray(item.answers) &&
        item.answers.every(
          (a: unknown) =>
            typeof a === "object" &&
            a !== null &&
            "prompt" in a &&
            typeof a.prompt === "string" &&
            "response" in a &&
            typeof a.response === "string",
        )
      );
    })
  );
}

const showDemoMoods = () => {};

export function DemoJournalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(blank);
  const current = useRef(blank);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<{ text: string; kind?: EntryKind }>({
    text: "",
  });
  const [limit, setLimit] = useState(24);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      const data: unknown = saved
        ? JSON.parse(saved)
        : { entries: demoEntries(new Date()), drafts: [] };
      if (
        typeof data !== "object" ||
        data === null ||
        !("entries" in data) ||
        !("drafts" in data) ||
        !validList(data.entries) ||
        !validList(data.drafts)
      )
        throw new Error();
      current.current = { entries: data.entries, drafts: data.drafts };
      if (!saved) sessionStorage.setItem(key, JSON.stringify(current.current));
    } catch {
      current.current = { entries: demoEntries(new Date()), drafts: [] };
      setFailed(true);
    }
    setState(current.current);
    setReady(true);
  }, []);

  function change(next: DemoState) {
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
      throw new Error(
        "Your browser could not save this demo. Keep this page open and free some device space.",
      );
    }
    current.current = next;
    setState(next);
  }
  function replace(rows: JournalEntry[], entry: JournalEntry) {
    return [entry, ...rows.filter((e) => e.entryId !== entry.entryId)];
  }
  function withoutDraft(id: string) {
    return current.current.drafts.filter((d) => d.entryId !== id);
  }
  const filtered = state.entries
    .filter((e) => matches(e, filter.text, filter.kind))
    .sort((a, b) => b.occurredAt - a.occurredAt);
  const { from, to } = moodWindow(new Date());
  const journal: Journal = {
    mode: "demo",
    entries: filtered.slice(0, limit),
    drafts: state.drafts,
    loading: !ready,
    more: filtered.length > limit,
    durable: true,
    conflicts: [],
    moods: state.entries
      .flatMap((e) =>
        e.mood !== undefined && e.occurredAt >= from && e.occurredAt < to
          ? [
              {
                entryId: e.entryId,
                timeZone: e.timeZone,
                occurredAt: e.occurredAt,
                mood: e.mood,
              },
            ]
          : [],
      )
      .sort((a, b) => a.occurredAt - b.occurredAt),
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
      const prior = current.current.entries.find(
        (e) => e.entryId === entry.entryId,
      );
      if ((prior?.version ?? 0) !== entry.version)
        throw new Error(
          "This entry changed. Keep your draft and reopen the latest version.",
        );
      change({
        entries: replace(current.current.entries, {
          ...entry,
          version: entry.version + 1,
          updatedAt: Date.now(),
        }),
        drafts: withoutDraft(entry.entryId),
      });
    },
    async remove(entry) {
      change({
        entries: current.current.entries.filter(
          (e) => e.entryId !== entry.entryId,
        ),
        drafts: withoutDraft(entry.entryId),
      });
    },
    async saveDraft(entry) {
      change({
        ...current.current,
        drafts: replace(current.current.drafts, entry),
      });
    },
    async discardDraft(id) {
      change({ ...current.current, drafts: withoutDraft(id) });
    },
    async getEntry(id) {
      return current.current.entries.find((e) => e.entryId === id) ?? null;
    },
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
    async prepareLogout() {},
  };
  return (
    <JournalContext.Provider value={journal}>
      {children}
    </JournalContext.Provider>
  );
}
