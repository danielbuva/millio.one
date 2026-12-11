"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import ArrowLeft from "./icons/ArrowLeft";
import ArrowRight from "./icons/ArrowRight";
import ArrowVertical from "./icons/ArrowVertical";
import {
  pageDirection,
  type PageDirection,
  verticalDirection,
} from "./navigation";
import { useBookScroll } from "./use-book-scroll";
import "@/styles/original/layout.css";

type Theme = "black" | "dim" | "light";

interface Preferences {
  muted: boolean;
  setMuted: (muted: boolean) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  accent: number;
  setAccent: (accent: number) => void;
  playTurn: () => void;
  direction: PageDirection | null;
  animate: (direction: PageDirection) => void;
}

const PreferencesContext = createContext<Preferences>({
  muted: false,
  setMuted() {},
  theme: "black",
  setTheme() {},
  accent: 0,
  setAccent() {},
  playTurn() {},
  direction: null,
  animate() {},
});
const colors = ["red", "orange", "yellow", "green", "blue", "purple", "pink"];
const recordings = [1, 2, 3, 4].map(
  (number) => `/original/PageTurn${number}.mp3`,
);

function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Still usable in this tab. */
  }
}

export function useMillioPreferences() {
  return useContext(PreferencesContext);
}

export function Layout({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("black");
  const [accent, setAccent] = useState(0);
  const [muted, setMuted] = useState(false);
  const [direction, setDirection] = useState<PageDirection | null>(null);
  const audio = useRef(new Map<number, HTMLAudioElement>());
  const playing = useRef<HTMLAudioElement | null>(null);
  const movement = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const stored = readPreference("theme");
    if (stored === "light" || stored === "black" || stored === "dim")
      setTheme(stored);
    const color = Number(readPreference("color"));
    if (Number.isInteger(color) && colors[color]) setAccent(color);
    setMuted(readPreference("millio-muted") === "true");
    const clips = audio.current;
    return () => {
      if (movement.current !== null) clearTimeout(movement.current);
      for (const clip of clips.values()) clip.pause();
      clips.clear();
    };
  }, []);

  function playTurn() {
    if (muted) return;
    const index = Math.floor(Math.random() * recordings.length);
    let clip = audio.current.get(index);
    if (!clip) {
      clip = new Audio(recordings[index]);
      clip.volume = 0.3;
      audio.current.set(index, clip);
    }
    playing.current?.pause();
    clip.currentTime = 0;
    playing.current = clip;
    clip.play().catch(() => {});
  }

  function animate(next: PageDirection) {
    if (movement.current !== null) clearTimeout(movement.current);
    setDirection(next);
    movement.current = setTimeout(() => setDirection(null), 110);
  }

  return (
    <PreferencesContext.Provider
      value={{
        muted,
        theme,
        accent,
        playTurn,
        direction,
        animate,
        setMuted(value) {
          if (value) playing.current?.pause();
          setMuted(value);
          writePreference("millio-muted", String(value));
        },
        setTheme(value) {
          setTheme(value);
          writePreference("theme", value);
        },
        setAccent(value) {
          if (!colors[value]) return;
          setAccent(value);
          writePreference("color", String(value));
        },
      }}
    >
      <div id={theme} className="millio-theme">
        <div id={colors[accent]}>
          <div id="base">
            <div id="base-container">{children}</div>
          </div>
        </div>
      </div>
    </PreferencesContext.Provider>
  );
}

interface PageWrapperProps {
  children: ReactNode;
  scrollLayout?: {
    header: ReactNode;
    footer: ReactNode;
    label: string;
    overlay?: ReactNode;
  };
  disabledLeft?: boolean;
  disabledRight?: boolean;
  hideLeft?: boolean;
  hideRight?: boolean;
  immersive?: boolean;
  onPageLeft?: () => void | Promise<void>;
  onPageRight?: () => void | Promise<void>;
  leftLabel?: string;
  rightLabel?: string;
  /** Vertical pages: the features stacked above and below the journal. */
  onPageUp?: () => void;
  onPageDown?: () => void;
  upLabel?: string;
  downLabel?: string;
  hideUp?: boolean;
  disabledVertical?: boolean;
}

export function PageWrapper({
  children,
  scrollLayout,
  disabledLeft,
  disabledRight,
  hideLeft,
  hideRight,
  immersive,
  onPageLeft,
  onPageRight,
  leftLabel = "turn page left",
  rightLabel = "turn page right",
  onPageUp,
  onPageDown,
  upLabel = "turn page up",
  downLabel = "turn page down",
  hideUp,
  disabledVertical,
}: PageWrapperProps) {
  const { playTurn, direction, animate } = useMillioPreferences();
  const turning = useRef(false);
  const [turnError, setTurnError] = useState(false);
  const scrollRef = useBookScroll(
    Boolean(scrollLayout && !scrollLayout.overlay),
  );
  const leftBlocked = !onPageLeft || disabledLeft || hideLeft;
  const rightBlocked = !onPageRight || disabledRight || hideRight;
  const blocked: Record<PageDirection, boolean> = {
    left: Boolean(leftBlocked),
    right: Boolean(rightBlocked),
    up: !onPageUp || Boolean(disabledVertical),
    down: !onPageDown || Boolean(disabledVertical),
  };
  const actions = {
    left: onPageLeft,
    right: onPageRight,
    up: onPageUp,
    down: onPageDown,
  };

  function turn(side: PageDirection) {
    if (turning.current || blocked[side]) return;
    const action = actions[side];
    setTurnError(false);
    animate(side);
    playTurn();
    turning.current = true;
    Promise.resolve()
      .then(() => action?.())
      .catch(() => setTurnError(true))
      .finally(() => {
        turning.current = false;
      });
  }

  useEffect(() => {
    function fromKeyboard(event: KeyboardEvent) {
      const side = pageDirection(event) ?? verticalDirection(event);
      if (side && !blocked[side]) {
        event.preventDefault();
        turn(side);
      }
    }
    document.addEventListener("keydown", fromKeyboard);
    return () => document.removeEventListener("keydown", fromKeyboard);
  });

  function verticalArrow(side: "up" | "down") {
    const handler = side === "up" ? onPageUp : onPageDown;
    if (!handler || (side === "up" && hideUp)) return null;
    return (
      <button
        type="button"
        className={`page-arrow-vertical ${side}-arrow${direction === side ? ` page-turn-${side}` : ""}`}
        data-page-turn={side}
        aria-label={side === "up" ? upLabel : downLabel}
        disabled={blocked[side]}
        onClick={() => turn(side)}
      >
        <ArrowVertical up={side === "up"} />
      </button>
    );
  }
  const up = verticalArrow("up");
  const down = verticalArrow("down");

  return (
    <div
      className={`book-page${immersive ? " book-page-immersive" : ""}${scrollLayout ? " book-page-contained" : ""}`}
    >
      <button
        type="button"
        className={`left-arrow page-arrow ${direction === "left" ? "page-turn-left" : ""}`}
        data-page-turn="left"
        aria-label={leftLabel}
        hidden={hideLeft}
        disabled={leftBlocked}
        onClick={() => turn("left")}
      >
        <ArrowLeft />
      </button>
      <div className="base-content">
        {scrollLayout ? (
          <>
            <header
              className="book-header"
              inert={Boolean(scrollLayout.overlay)}
            >
              {up}
              {scrollLayout.header}
            </header>
            <section
              aria-label={scrollLayout.label}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: Browser keyboard scrolling requires a focusable scroll pane.
              tabIndex={0}
              ref={scrollRef}
              className="book-scroll"
              inert={Boolean(scrollLayout.overlay)}
            >
              {children}
            </section>
            <div className="book-footer" inert={Boolean(scrollLayout.overlay)}>
              {scrollLayout.footer}
              {down}
            </div>
            {scrollLayout.overlay}
          </>
        ) : (
          <>
            {up}
            {children}
            {down}
          </>
        )}
        {turnError && (
          <p className="turn-error" role="alert">
            that page couldn’t turn. try again.
          </p>
        )}
      </div>
      <button
        type="button"
        className={`right-arrow page-arrow ${direction === "right" ? "page-turn-right" : ""}`}
        data-page-turn="right"
        aria-label={rightLabel}
        hidden={hideRight}
        disabled={rightBlocked}
        onClick={() => turn("right")}
      >
        <ArrowRight />
      </button>
    </div>
  );
}

export function NavBar({
  left,
  middle,
  right,
}: {
  left?: ReactNode;
  middle?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <nav className="nav-bar" aria-label="journal navigation">
      {left}
      {middle}
      {right}
    </nav>
  );
}
