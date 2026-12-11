"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useOwnerProfile } from "@/components/auth/owner-profile";
import type { DraftWriter } from "@/components/journal/draft-writer";
import { useJournal } from "@/hooks/journal/context";
import type { EntryKind } from "@/convex/model";
import { afterPaint } from "./after-paint";
import UserMenu from "./icons/UserMenu";
import { JournalHome, MoodOverview } from "./JournalHome";
import { Journey } from "./Journey";
import { entryHash } from "./journey-data";
import { NavBar, PageWrapper } from "./Layout";
import {
  Breathe,
  EntryReader,
  ConfirmLogout,
  Preferences,
  Reflection,
  You,
  preloadScreen,
  preloadScreens,
  watchIntent,
} from "./screens";
import { prepareDemo } from "@/components/auth/prepare-demo";
import { SyncNotice } from "@/components/journal/SyncNotice";
import "@/styles/original/book.css";

const reflectionPages = {
  "morning/check-in": "daily",
  "evening/check-in": "nightly",
  "mood/check-in": "mood",
} as const;

type ReflectionKind = Exclude<EntryKind, "breathing">;
function reflectionFor(page: string): ReflectionKind | undefined {
  if (
    page === "morning/check-in" ||
    page === "evening/check-in" ||
    page === "mood/check-in"
  )
    return reflectionPages[page];
}

function getPage() {
  const hash = window.location.hash.slice(1);
  if (hash === "history") return "journey";
  if (hash === "daily") return "morning/check-in";
  if (hash === "nightly") return "evening/check-in";
  if (hash === "breathing") return "breathe";
  return hash || "home";
}
function go(next: string) {
  if (getPage() !== next) window.location.hash = next;
}

function entryIdFromPage(page: string) {
  if (!page.startsWith("entry/") && !page.startsWith("edit/")) return null;
  try {
    return decodeURIComponent(page.slice(page.indexOf("/") + 1));
  } catch {
    return null;
  }
}

function isBreathing(page: string) {
  return page === "breathe" || page === "breathe/now";
}

export function JournalBook() {
  const journal = useJournal();
  const owner = useOwnerProfile();
  const demo = journal.mode === "demo";
  const [now, setNow] = useState<Date | null>(null);
  const [pace, setPace] = useState<number>();
  const [page, setPage] = useState("home");
  const book = useRef<HTMLDivElement>(null);
  const [turnFailed, setTurnFailed] = useState(false);
  useEffect(() => {
    if (book.current) return watchIntent(book.current);
  }, []);
  useEffect(() => {
    return afterPaint(() => {
      preloadScreens()
        .then(([reflection]) => {
          if (demo) return prepareDemo(reflection.preloadDetails);
        })
        .catch(() => {
          // Speculative requests may fail offline. Navigation handles real failures.
        });
    });
  }, [demo]);
  const activeDraft = useRef<DraftWriter | null>(null);
  const breathingOrigin = useRef("mood");
  const profileOrigin = useRef("home");
  const reflectionOrigin = useRef<string | null>(null);
  const registerWriter = useCallback((writer: DraftWriter) => {
    activeDraft.current = writer;
    return () => {
      if (activeDraft.current === writer) activeDraft.current = null;
    };
  }, []);
  useEffect(() => {
    let acceptedUrl = window.location.href.split("#")[0];
    let acceptedPage = getPage();
    let request = 0;

    async function acceptPage() {
      const navigation = ++request;
      const targetUrl = window.location.href;
      const nextPage = getPage();
      const loading = preloadScreen(nextPage);
      if (loading) {
        // The URL may have changed again while the old screen was interactive.
        // Flush only after the download so edits during the wait are included.
        try {
          await loading;
        } catch {
          if (request !== navigation || window.location.href !== targetUrl)
            return;
          window.history.replaceState(window.history.state, "", acceptedUrl);
          setTurnFailed(true);
          return;
        }
        if (request !== navigation || window.location.href !== targetUrl)
          return;
      }
      setTurnFailed(false);
      const writer = activeDraft.current;
      // Keep the editor mounted even when browser history changes the URL
      // before an asynchronous IndexedDB write has completed.
      while (writer?.needsFlush) {
        const saved = await writer.flush();
        if (request !== navigation || window.location.href !== targetUrl)
          return;
        if (!saved) {
          window.history.replaceState(window.history.state, "", acceptedUrl);
          return;
        }
      }
      if (isBreathing(nextPage) && !isBreathing(acceptedPage)) {
        breathingOrigin.current =
          acceptedPage === "mood/check-in" ? "journey" : acceptedPage;
      }
      if (isBreathing(acceptedPage) && !isBreathing(nextPage))
        setPace(undefined);
      if (reflectionFor(nextPage) && !reflectionFor(acceptedPage)) {
        reflectionOrigin.current = acceptedPage;
      }
      if (
        nextPage === "you" &&
        !["you", "preferences"].includes(acceptedPage)
      ) {
        profileOrigin.current = acceptedPage;
      }
      acceptedUrl = targetUrl;
      acceptedPage = nextPage;
      // React.lazy can still suspend on its first render of a warm module.
      if (loading) startTransition(() => setPage(nextPage));
      else setPage(nextPage);
    }
    void acceptPage();
    window.addEventListener("hashchange", acceptPage);
    return () => {
      request++;
      window.removeEventListener("hashchange", acceptPage);
    };
  }, []);
  const entryId = entryIdFromPage(page);
  const { focusEntry, setMoodsVisible } = journal;
  const previousPage = useRef(page);
  useEffect(() => {
    function update() {
      setNow(new Date());
    }
    update();
    const timer = setInterval(update, 30_000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  useEffect(() => {
    focusEntry(entryId);
    return () => focusEntry(null);
  }, [focusEntry, entryId]);
  useEffect(() => {
    setMoodsVisible(page === "mood");
    return () => setMoodsVisible(false);
  }, [setMoodsVisible, page]);
  useEffect(() => {
    if (previousPage.current !== page) {
      previousPage.current = page;
      window.scrollTo(0, 0);
    }
  }, [page]);

  const historical =
    entryId === null
      ? undefined
      : (journal.entries.find((entry) => entry.entryId === entryId) ??
        (journal.focused.id === entryId ? journal.focused.entry : undefined));
  const draft =
    entryId === null
      ? undefined
      : journal.drafts.find((entry) => entry.entryId === entryId);
  const kind = reflectionFor(page);
  const edit = page.startsWith("edit/") ? (draft ?? historical) : undefined;

  function screen() {
    if (page === "home") {
      return (
        <JournalHome
          name={demo ? undefined : owner?.displayName}
          now={now}
          go={go}
          hasDaily={journal.hasDailyToday}
          hasNightly={journal.hasNightlyToday}
        />
      );
    }
    if (page === "mood") {
      return (
        <MoodOverview
          average={journal.lifetimeMood?.mean ?? null}
          loading={journal.lifetimeMood === undefined}
          go={go}
        />
      );
    }
    if (page === "journey")
      return <Journey journal={journal} go={go} now={now ?? new Date(0)} />;
    if (page === "you")
      return (
        <You
          demo={demo}
          onBack={() => go(profileOrigin.current)}
          onLogout={() => go("logout")}
        />
      );
    if (page === "preferences")
      return <Preferences demo={demo} onBack={() => go("you")} />;
    if (page === "logout") {
      return (
        <ConfirmLogout
          name={demo ? "demo user" : undefined}
          onHome={() => go("home")}
          onLogout={() => window.location.assign("/")}
        />
      );
    }
    if (isBreathing(page)) {
      return (
        <Breathe
          key="breathe"
          onExit={() => go(breathingOrigin.current)}
          onComplete={() => go("journey")}
          initialPace={pace}
          activeOnMount={page === "breathe/now"}
        />
      );
    }
    if (kind) {
      const unfinished = journal.drafts.find(
        (entry) => entry.kind === kind && entry.version === 0,
      );
      return journal.loading && !unfinished ? (
        <LoadingPage />
      ) : (
        <Reflection
          key={kind}
          kind={kind}
          entry={unfinished}
          registerWriter={registerWriter}
          onExit={() =>
            go(reflectionOrigin.current ?? (kind === "mood" ? "mood" : "home"))
          }
          onComplete={() => go("journey")}
        />
      );
    }
    if (edit && edit.kind !== "breathing") {
      return (
        <Reflection
          key={edit.entryId}
          kind={edit.kind}
          entry={edit}
          registerWriter={registerWriter}
          onExit={() => go(edit.version ? entryHash(edit.entryId) : "journey")}
          onComplete={() => go(entryHash(edit.entryId))}
        />
      );
    }
    if (page.startsWith("entry/") && historical && now) {
      return (
        <EntryReader
          key={historical.entryId}
          entry={historical}
          journal={journal}
          go={go}
          now={now}
          onBreatheAgain={(newPace) => {
            setPace(newPace);
            go("breathe");
          }}
        />
      );
    }
    if (
      entryId &&
      (journal.loading ||
        (historical === undefined && journal.focused.entry !== null))
    ) {
      return <LoadingPage />;
    }
    return (
      <PageWrapper onPageLeft={() => go("journey")} hideRight>
        <h1>page not found.</h1>
        <NavBar
          middle={
            <a className="nav-link" href="#journey">
              go back
            </a>
          }
        />
      </PageWrapper>
    );
  }
  const showPerson =
    page !== "breathe/now" &&
    page !== "you" &&
    page !== "logout" &&
    page !== "preferences";
  return (
    <div className="journal-book" ref={book}>
      {showPerson && <UserMenu href="#you" />}
      {screen()}
      {(turnFailed || page !== "breathe/now") && (
        <div className="original-sync">
          {turnFailed && (
            <p className="j-notice" role="alert">
              that page couldn’t turn. try again.
            </p>
          )}
          {page !== "breathe/now" && <SyncNotice journal={journal} />}
        </div>
      )}
    </div>
  );
}

function LoadingPage() {
  return (
    <PageWrapper hideLeft hideRight>
      <p className="original-wait" role="status">
        opening your journal…
      </p>
    </PageWrapper>
  );
}
