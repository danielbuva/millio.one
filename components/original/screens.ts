import { lazy } from "react";
import { shelfNeighbour } from "./features/shelf";

// Share a single request across idle work, intent, and the actual turn.
// A failed speculative request must not prevent a later navigation attempt.
function screen<T>(load: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return () =>
    (pending ??= load().catch((error) => {
      pending = undefined;
      throw error;
    }));
}

const reflection = screen(() => import("./reflections/Reflection"));
const breathing = screen(() => import("./breathe/Breathe"));
const reader = screen(() => import("./EntryReader"));
const profile = screen(() => import("./public/You"));
const writing = screen(() => import("./features/Write"));
const sitting = screen(() => import("./features/Sit"));
const insights = screen(() => import("./features/Insights"));

export const Write = lazy(async () => ({ default: (await writing()).Write }));
export const Sit = lazy(async () => ({ default: (await sitting()).Sit }));
export const Insights = lazy(async () => ({
  default: (await insights()).Insights,
}));

export const Reflection = lazy(async () => ({
  default: (await reflection()).Reflection,
}));
export const Breathe = lazy(async () => ({
  default: (await breathing()).Breathe,
}));
export const EntryReader = lazy(async () => ({
  default: (await reader()).EntryReader,
}));
export const You = lazy(async () => ({ default: (await profile()).You }));
export const Preferences = lazy(async () => ({
  default: (await profile()).Preferences,
}));
export const ConfirmLogout = lazy(async () => ({
  default: (await profile()).ConfirmLogout,
}));

export function preloadScreen(page: string) {
  if (page === "write") return writing();
  if (page === "sit") return sitting();
  if (page === "insights") return insights();
  // On a direct link the journal may still be resolving the entry kind.
  if (page.startsWith("edit/")) return Promise.all([reflection(), writing()]);
  if (page.endsWith("/check-in")) return reflection();
  if (page === "breathe" || page === "breathe/now") return breathing();
  if (page.startsWith("entry/")) return reader();
  if (page === "you" || page === "preferences" || page === "logout")
    return profile();
}

export function preloadScreens() {
  return Promise.all([
    reflection(), breathing(), reader(), profile(), writing(), sitting(), insights(),
  ] as const);
}

// Capture pointerenter (which doesn't bubble) on the book, including SVG links.
export function watchIntent(book: HTMLElement) {
  function destination({ target }: Event) {
    if (!(target instanceof Element)) return;
    const link = target.closest("a[href], [data-preload], [data-page-turn]");
    if (!link) return;
    if (link instanceof HTMLAnchorElement)
      return preloadScreen(link.hash.slice(1));
    if (link.hasAttribute("data-page-turn")) {
      // The overview arrows lead to pages with entry or breathing links.
      // A restored edit can also return directly to the reader.
      const current = location.hash.slice(1) || "home";
      const direction = link.getAttribute("data-page-turn");
      if (direction === "up" || direction === "down")
        return preloadScreen(shelfNeighbour(current, direction, "home"));
      const right = direction === "right";
      if (current === "home") return right ? breathing() : reader();
      if ((current === "mood" && right) || current.startsWith("edit/"))
        return reader();
      if (current === "journey" && !right) return breathing();
    }
    return preloadScreen(link.getAttribute("data-preload") ?? "");
  }
  function prepare(event: Event) {
    destination(event)?.catch(() => {});
  }
  const events = ["pointerenter", "focus", "touchstart"];
  for (const name of events)
    book.addEventListener(name, prepare, { capture: true, passive: true });
  return () => {
    for (const name of events) book.removeEventListener(name, prepare, true);
  };
}
