"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useEffectEvent,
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
import { usePageSwipe } from "./use-page-swipe";
import { usePageTurn } from "./use-page-turn";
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
  animate() {},
});
const colors = ["red", "orange", "yellow", "green", "blue", "purple", "pink"];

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
  // Keep all speculative audio off until we have read this device’s preference.
  const [muted, setMuted] = useState(true);
  const canvas = useRef<HTMLDivElement>(null);
  const { playTurn, stopTurn } = usePageTurn(muted);
  const movement = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const { dataset } = document.documentElement;
    const stored = dataset.theme ?? readPreference("theme");
    if (stored === "light" || stored === "dim") {
      dataset.theme = stored;
      setTheme(stored);
    }
    const color = Number(dataset.color ?? readPreference("color"));
    if (Number.isInteger(color) && colors[color]) setAccent(color);
    setMuted(readPreference("millio-muted") === "true");
    return () => {
      if (movement.current !== null) clearTimeout(movement.current);
    };
  }, []);

  function animate(next: PageDirection) {
    // The canvas survives a page change. Pulse just its arrow, without
    // broadcasting two preference updates to the entire book on every turn.
    const element = canvas.current;
    if (!element) return;
    if (movement.current !== null) clearTimeout(movement.current);
    element.dataset.turnFeedback = next;
    movement.current = setTimeout(() => {
      delete element.dataset.turnFeedback;
      movement.current = null;
    }, 110);
  }

  return (
    <PreferencesContext.Provider
      value={{
        muted,
        theme,
        accent,
        playTurn,
        animate,
        setMuted(value) {
          if (value) stopTurn();
          setMuted(value);
          writePreference("millio-muted", String(value));
        },
        setTheme(value) {
          if (value === "black") delete document.documentElement.dataset.theme;
          else document.documentElement.dataset.theme = value;
          setTheme(value);
          writePreference("theme", value);
        },
        setAccent(value) {
          if (!colors[value]) return;
          document.documentElement.dataset.color = String(value);
          setAccent(value);
          writePreference("color", String(value));
        },
      }}
    >
      <div id={theme} className="millio-theme">
        <div id={colors[accent]}>
          <div id="base">
            <div id="base-container" ref={canvas}>
              {children}
            </div>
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
  hideVerticalArrows?: boolean;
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
  hideVerticalArrows,
  disabledVertical,
}: PageWrapperProps) {
  const { playTurn, animate } = useMillioPreferences();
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
    if (turnError) setTurnError(false);
    animate(side);
    if (side === "left" || side === "right") playTurn();
    turning.current = true;
    Promise.resolve()
      .then(() => action?.())
      .catch(() => setTurnError(true))
      .finally(() => {
        turning.current = false;
      });
  }

  // Keep one subscription while typing, but use the current actions and
  // validation state when a navigation key actually arrives.
  const fromKeyboard = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Enter" && !event.key.startsWith("Arrow")) return;
    const side =
      event.key === "ArrowUp" || event.key === "ArrowDown"
        ? verticalDirection(event)
        : pageDirection(event);
    if (side && !blocked[side]) {
      event.preventDefault();
      turn(side);
    }
  });
  useEffect(() => {
    document.addEventListener("keydown", fromKeyboard);
    return () => document.removeEventListener("keydown", fromKeyboard);
  }, []);

  function verticalArrow(side: "up" | "down") {
    const handler = side === "up" ? onPageUp : onPageDown;
    if (!handler || hideVerticalArrows) return null;
    return (
      <button
        type="button"
        className={`page-arrow-vertical ${side}-arrow`}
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
  const swipes = usePageSwipe(
    scrollRef,
    turn,
    Boolean(onPageLeft && onPageRight),
  );
  const swipeable =
    scrollLayout && !scrollLayout.overlay && (onPageUp || onPageDown);

  return (
    <div
      {...(swipeable ? swipes : {})}
      className={`book-page${immersive ? " book-page-immersive" : ""}${scrollLayout ? " book-page-contained" : ""}`}
    >
      <button
        type="button"
        className="left-arrow page-arrow"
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
        className="right-arrow page-arrow"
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
