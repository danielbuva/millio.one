import { lazy } from "react";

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
  if (page.endsWith("/check-in") || page.startsWith("edit/"))
    return reflection();
  if (page === "breathe" || page === "breathe/now") return breathing();
  if (page.startsWith("entry/")) return reader();
  if (page === "you" || page === "preferences" || page === "logout")
    return profile();
}

export function preloadScreens() {
  return Promise.all([reflection(), breathing(), reader(), profile()] as const);
}

export function afterPaint(work: () => void) {
  let idle: number | undefined;
  let frame = requestAnimationFrame(() => {
    if (typeof window.requestIdleCallback === "function")
      idle = requestIdleCallback(work);
    else frame = requestAnimationFrame(work);
  });
  return () => {
    cancelAnimationFrame(frame);
    if (idle !== undefined) cancelIdleCallback(idle);
  };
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
      const right = link.getAttribute("data-page-turn") === "right";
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
