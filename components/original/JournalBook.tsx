"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useOwnerProfile } from "@/components/auth/owner-profile";
import type { DraftWriter } from "@/components/journal/draft-writer";
import { useJournal } from "@/hooks/journal/context";
import type { EntryKind } from "@/convex/model";
import { afterPaint } from "./after-paint";
import { Archive, type ArchiveView } from "./features/Archive";
import { Insights } from "./features/Insights";
import { Letters, type LetterDraft } from "./features/Letters";
import { Retrospective, type ReviewSelection } from "./features/Retrospective";
import { slideBetween } from "./navigation";
import { turnJournalPage } from "./turn-journal-page";
import { Sit } from "./features/Sit";
import { Write } from "./features/Write";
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

type ReflectionKind = Extract<EntryKind, "daily" | "nightly" | "mood">;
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
  const [slide, setSlide] = useState<"up" | "down" | null>(null);
  const book = useRef<HTMLDivElement>(null);
  const [turnFailed, setTurnFailed] = useState(false);
  useEffect(() => {
    if (book.current) return watchIntent(book.current);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const cancel = afterPaint(() => {
      preloadScreens()
        .then(async ([reflection]) => {
          if (demo)
            return prepareDemo(reflection.preloadDetails, controller.signal);
          // An open private journal must still finish a reflection if the
          // connection drops. Keep its code in memory, outside the demo cache.
          await reflection.preloadDetails();
        })
        .catch(() => {
          // Speculative requests may fail offline. Navigation handles real failures.
        });
    });
    return () => {
      cancel();
      controller.abort();
    };
  }, [demo]);
  type PageWriter = Pick<DraftWriter, "needsFlush" | "flush">;
  const activeWriter = useRef<PageWriter | null>(null);
  const archiveView = useRef<ArchiveView | null>(null);
  const [review, setReview] = useState<ReviewSelection>({ cursor: 0 });
  const entryOrigin = useRef("journey");
  const [letterDraft, setLetterDraft] = useState<LetterDraft | null>(null);
  const breathingOrigin = useRef("mood");
  const profileOrigin = useRef("home");
  const reflectionOrigin = useRef<string | null>(null);
  const registerWriter = useCallback((writer: PageWriter) => {
    activeWriter.current = writer;
    return () => {
      if (activeWriter.current === writer) activeWriter.current = null;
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
          setNow(new Date());
          setTurnFailed(true);
          return;
        }
        if (request !== navigation || window.location.href !== targetUrl)
          return;
      }
      setTurnFailed(false);
      const writer = activeWriter.current;
      // Keep the editor or timer mounted until the pending write succeeds,
      // even if browser history already changed the URL.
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
      if (nextPage.startsWith("entry/") && !entryIdFromPage(acceptedPage)) {
        entryOrigin.current = [
          "calendar",
          "search",
          "bookmarks",
          "memories",
          "year",
        ].includes(acceptedPage)
          ? acceptedPage
          : "journey";
      }
      const from = acceptedPage;
      const direction = slideBetween(from, nextPage);
      acceptedUrl = targetUrl;
      acceptedPage = nextPage;
      // React.lazy can still suspend on its first render of a warm module.
      function turn() {
        setNow(new Date());
        setSlide(direction);
        setPage(nextPage);
      }
      if (loading) startTransition(turn);
      else turnJournalPage(from, nextPage, turn);
    }
    void acceptPage();
    window.addEventListener("hashchange", acceptPage);
    return () => {
      request++;
      window.removeEventListener("hashchange", acceptPage);
    };
  }, []);
  const entryId = entryIdFromPage(page);
  const { focusEntry, setMoodsVisible, setKeepsakesVisible } = journal;
  const previousPage = useRef(page);
  const lastEntryAt =
    page === "home" ? journal.entries[0]?.occurredAt : undefined;
  useEffect(() => {
    // The reader and journey compare dates across time zones. Refresh at
    // quarter-hour boundaries for offset zones. Only the live graph needs
    // a continuously advancing time axis.
    if (!now) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update() {
      clearTimeout(timer);
      if (!document.hidden) setNow(new Date());
    }
    function visible() {
      if (document.hidden) clearTimeout(timer);
      else update();
    }
    if (!document.hidden) {
      const time = now.getTime();
      const next = new Date(now);
      next.setHours(24, 0, 0, 0);
      let wake = next.getTime();
      if (page === "insights") wake = time + 30_000;
      if (page === "journey" || page.startsWith("entry/"))
        wake = time + 900_000 - (time % 900_000);
      if (page === "home") {
        for (const hour of [12, 17]) {
          const boundary = new Date(now).setHours(hour, 0, 0, 0);
          if (boundary > time) wake = Math.min(wake, boundary);
        }
        if (lastEntryAt) {
          for (const age of [3_600_000, 86_400_000, 7 * 86_400_000]) {
            const boundary = lastEntryAt + age;
            if (boundary > time) wake = Math.min(wake, boundary);
          }
        }
      }
      timer = setTimeout(update, Math.max(1, wake - Date.now()));
    }
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("focus", update);
    };
  }, [now, page, lastEntryAt]);
  useLayoutEffect(() => {
    focusEntry(entryId);
    return () => focusEntry(null);
  }, [focusEntry, entryId]);
  useLayoutEffect(() => {
    setKeepsakesVisible?.(
      page === "letters" || page === "bookmarks"
        ? page
        : page.startsWith("entry/") && entryId
          ? entryOrigin.current === "bookmarks"
            ? "bookmarks"
            : "entry"
          : null,
    );
    return () => setKeepsakesVisible?.(null);
  }, [page, entryId, setKeepsakesVisible]);
  useLayoutEffect(() => {
    setMoodsVisible(page === "mood" || page === "insights" ? page : false);
    return () => setMoodsVisible(false);
  }, [setMoodsVisible, page]);
  useEffect(() => {
    if (previousPage.current !== page) {
      previousPage.current = page;
      window.scrollTo(0, 0);
      // After a vertical turn, a long page takes keyboard focus so the
      // arrow keys scroll it. Short pages keep focus on the document, where
      // Up and Down continue to turn.
      if (slide) {
        const pane = document.querySelector<HTMLElement>(
          ".vertical-page .book-scroll",
        );
        if (pane && pane.scrollHeight > pane.clientHeight + 4)
          pane.focus({ preventScroll: true });
      }
    }
  }, [page, slide]);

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
    if (page === "calendar" || page === "search" || page === "bookmarks") {
      return (
        <Archive
          key={page}
          page={page}
          now={now ?? new Date()}
          viewRef={archiveView}
          onBack={() => go("journey")}
        />
      );
    }
    if (page === "memories" || page === "year") {
      return (
        <Retrospective
          page={page}
          now={now ?? new Date()}
          selection={review}
          onSelect={setReview}
          onBack={() => go("journey")}
        />
      );
    }
    if (page === "letters") {
      return (
        <Letters
          now={now ?? new Date()}
          draft={letterDraft}
          onDraft={(next) =>
            setLetterDraft((current) =>
              next === null && current !== letterDraft ? current : next,
            )
          }
          onBack={() => go("journey")}
        />
      );
    }
    if (page === "write") {
      const unfinished = journal.drafts.some(
        (entry) => entry.kind === "note" && entry.version === 0,
      );
      // Wait for stored drafts so a reload reopens the unfinished page.
      return journal.loading && !unfinished ? (
        <LoadingPage />
      ) : (
        <Write
          key="write"
          registerWriter={registerWriter}
          onDown={() => go("home")}
        />
      );
    }
    if (page === "sit") {
      return <Sit onUp={() => go("mood")} registerWriter={registerWriter} />;
    }
    if (page === "insights") {
      return journal.loading && journal.entries.length === 0 ? (
        <LoadingPage />
      ) : (
        <Insights onDown={() => go("mood")} now={now ?? new Date()} />
      );
    }
    if (page === "home") {
      return (
        <JournalHome
          name={demo ? undefined : owner?.displayName}
          now={now}
          go={go}
          hasDaily={journal.hasDailyToday}
          hasNightly={journal.hasNightlyToday}
          lastEntryAt={journal.entries[0]?.occurredAt}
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
    if (edit?.kind === "note") {
      return (
        <Write
          key={edit.entryId}
          entry={edit}
          registerWriter={registerWriter}
          onExit={() => go(edit.version ? entryHash(edit.entryId) : "write")}
          onSaved={() => go(entryHash(edit.entryId))}
        />
      );
    }
    if (
      edit &&
      (edit.kind === "daily" || edit.kind === "nightly" || edit.kind === "mood")
    ) {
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
          returnPage={entryOrigin.current}
          journal={journal}
          go={go}
          now={now}
          onBreatheAgain={(newPace) => {
            setPace(newPace);
            go("breathe");
          }}
          onSitAgain={() => go("sit")}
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
  const showSync = page !== "breathe/now" && page !== "sit";
  const showPerson =
    page !== "breathe/now" &&
    page !== "you" &&
    page !== "logout" &&
    page !== "preferences";
  return (
    <div className="journal-book" ref={book}>
      {showPerson && <UserMenu href="#you" />}
      {slide ? (
        <div key={page} className={`vertical-page slide-${slide}`}>
          {screen()}
        </div>
      ) : (
        screen()
      )}
      {(turnFailed || showSync) && (
        <div className="original-sync">
          {turnFailed && (
            <p className="j-notice" role="alert">
              that page couldn’t turn. try again.
            </p>
          )}
          {showSync && <SyncNotice journal={journal} />}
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
