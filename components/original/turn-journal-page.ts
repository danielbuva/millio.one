import { flushSync } from "react-dom";
import { paperMotion } from "./navigation";

let active: ViewTransition | undefined;

// Only the browser keeps a picture of the outgoing page. A second live copy
// would keep editors, recordings, timers and keyboard listeners running.
export function turnJournalPage(from: string, to: string, turn: () => void) {
  const previous = active;
  active = undefined;
  previous?.skipTransition();
  const motion = paperMotion(from, to);
  if (
    !motion ||
    !document.startViewTransition ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    // A skipped transition still calls its update. Retire it immediately
    // even if this turn has no replacement snapshot (e.g. reduced motion).
    if (previous) delete document.documentElement.dataset.paperMotion;
    turn();
    return;
  }

  const root = document.documentElement;
  root.dataset.paperMotion = motion;
  const url = location.href;
  const transition = document.startViewTransition(() => {
    // The browser schedules the snapshot asynchronously. A newer turn or a
    // browser Back gesture can already have selected a different page.
    if (url === location.href && transition === active) flushSync(turn);
  });
  active = transition;
  const release = () => {
    if (transition !== active) return;
    delete root.dataset.paperMotion;
    active = undefined;
  };
  transition.finished.then(release, release);
}
