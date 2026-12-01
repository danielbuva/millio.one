"use client";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import type { EntryKind, JournalEntry } from "@/convex/model";
import { useJournal, type Journal } from "@/hooks/journal/provider";
import { Wordmark } from "@/components/brand";
import { Breathing } from "./Breathing";
import { Editor } from "./Editor";
import { EntryReader } from "./EntryReader";
import { History } from "./History";
import { Glyph } from "./Illustration";
import { MoodPatterns } from "./MoodPatterns";
import { Preferences, useAppearance } from "./Preferences";
import { SyncNotice } from "./SyncNotice";
import { Today } from "./Today";
import { goTo, kinds, newEntry } from "./presentation";
import "@/styles/journal.css";

const navigation = [
  { id: "today", label: "Today", icon: "today" },
  { id: "history", label: "History", icon: "history" },
  { id: "patterns", label: "Mood patterns", icon: "patterns" },
  { id: "breathing", label: "Breathing", icon: "breathing" },
  { id: "settings", label: "Preferences", icon: "settings" },
] as const;

function subscribeRoute(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}
function currentRoute() {
  return window.location.hash.slice(1) || "today";
}
const initialRoute = () => "today";

function EntrySurface({
  mode,
  id,
  kind,
  journal,
}: {
  mode: "entry" | "edit" | "compose";
  id: string;
  kind?: EntryKind;
  journal: Journal;
}) {
  const [blank] = useState(() =>
    kind ? { ...newEntry(kind), entryId: id } : null,
  );
  const [editingSource, setEditingSource] = useState<JournalEntry | null>(null);
  const focus = journal.focusEntry;
  useEffect(() => {
    if (mode === "compose") return;
    focus(id);
    return () => focus(null);
  }, [focus, id, mode]);
  const draft =
    mode === "entry" ? null : journal.drafts.find((e) => e.entryId === id);
  const fromList = journal.entries.find((e) => e.entryId === id);
  const focused = journal.focused.id === id ? journal.focused.entry : undefined;
  const stored = focused === undefined ? fromList : focused;
  const source = draft || stored || (!journal.loading && blank);
  useEffect(() => {
    if (mode !== "entry" && !editingSource && source) setEditingSource(source);
  }, [mode, source, editingSource]);
  if (mode !== "entry" && editingSource)
    return <Editor journal={journal} initial={editingSource} />;
  if (mode === "entry" && stored)
    return <EntryReader journal={journal} entry={stored} />;
  if (
    source ||
    journal.loading ||
    (mode !== "compose" && focused === undefined)
  )
    return <p role="status">Opening your page…</p>;
  return (
    <div className="j-empty">
      <h1 tabIndex={-1}>Page unavailable.</h1>
      <p>It may have been deleted or be unavailable on this device.</p>
      <a href="#history">Return to history</a>
    </div>
  );
}

export function JournalWorkspace() {
  const journal = useJournal();
  const route = useSyncExternalStore(
    subscribeRoute,
    currentRoute,
    initialRoute,
  );
  const { appearance, change } = useAppearance();
  const [screen, param, id] = route.split("/");
  const compose = kinds.find((k) => k === param && k !== "breathing");
  const alias = kinds.find((k) => k === screen && k !== "breathing");
  const prev = useRef(route);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (alias) {
      window.history.replaceState(
        null,
        "",
        `#compose/${alias}/${crypto.randomUUID()}`,
      );
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }, [alias]);
  useEffect(() => {
    if (prev.current === route) return;
    prev.current = route;
    window.scrollTo(0, 0);
    const target =
      main.current?.querySelector<HTMLElement>("h1") ?? main.current;
    target?.focus({ preventScroll: true });
  }, [route]);

  function start(kind: EntryKind) {
    goTo(
      kind === "breathing"
        ? "breathing"
        : `compose/${kind}/${crypto.randomUUID()}`,
    );
  }
  const active =
    screen === "edit" || screen === "entry"
      ? "history"
      : screen === "compose"
        ? "today"
        : screen;
  const demo = journal.mode === "demo";
  let page: ReactNode;
  if (screen === "history") page = <History journal={journal} />;
  else if (screen === "patterns")
    page = <MoodPatterns journal={journal} start={() => start("mood")} />;
  else if (screen === "breathing") page = <Breathing journal={journal} />;
  else if (screen === "settings")
    page = (
      <Preferences journal={journal} appearance={appearance} change={change} />
    );
  else if (screen === "compose" && compose && id)
    page = (
      <EntrySurface
        key={route}
        mode="compose"
        id={id}
        kind={compose}
        journal={journal}
      />
    );
  else if ((screen === "edit" || screen === "entry") && param)
    page = (
      <EntrySurface key={route} mode={screen} id={param} journal={journal} />
    );
  else if (alias) page = <p role="status">Opening your page…</p>;
  else page = <Today journal={journal} start={start} />;
  return (
    <div className="journal-app" data-appearance={appearance}>
      <button
        type="button"
        className="j-skip"
        onClick={() => main.current?.focus()}
      >
        Skip to journal content
      </button>
      <header className="j-mast">
        <a href="/" aria-label="Millio One home">
          <Wordmark />
        </a>
        <div className="j-mast-meta">
          {demo ? (
            <>
              <span className="j-demo-label">Demo journal</span>
              <a href="/">
                Exit demo <span aria-hidden="true">↗</span>
              </a>
            </>
          ) : (
            <Link href="/account">
              Account <span aria-hidden="true">↗</span>
            </Link>
          )}
        </div>
      </header>
      <div className="j-shell">
        <nav aria-label="Journal" className="j-nav">
          {navigation.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              aria-current={active === item.id ? "page" : undefined}
            >
              <Glyph name={item.icon} size={19} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
        <main className="j-main" id="journal-content" tabIndex={-1} ref={main}>
          <SyncNotice journal={journal} />
          {page}
        </main>
      </div>
    </div>
  );
}
