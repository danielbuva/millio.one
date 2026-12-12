export type PageDirection = "left" | "right" | "up" | "down";

const reservedTarget = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  "summary",
  "[contenteditable]:not([contenteditable=false])",
  "[role=button]",
  "[role=slider]",
  "[role=tab]",
  "[role=radio]",
  "[role=checkbox]",
  "[role=dialog]",
].join(",");

function ignored(event: KeyboardEvent) {
  return (
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.target instanceof Element && event.target.closest(reservedTarget))
  );
}

export function pageDirection(event: KeyboardEvent): PageDirection | null {
  if (ignored(event)) return null;
  switch (event.key) {
    case "ArrowLeft":
      return "left";
    case "ArrowRight":
    case "Enter":
      return "right";
    default:
      return null;
  }
}

// Up and Down turn the page vertically, unless a scroll pane has focus and
// the reader is using the keys to scroll it.
export function verticalDirection(event: KeyboardEvent): PageDirection | null {
  if (
    ignored(event) ||
    (event.target instanceof Element && event.target.closest(".book-scroll"))
  )
    return null;
  if (event.key === "ArrowUp") return "up";
  if (event.key === "ArrowDown") return "down";
  return null;
}

// Each pair lists the page we leave and the page that slides upwards.
// Returning through an arrow, a link or browser history reverses the motion.
const upwardSlides = [
  ["home", "write"],
  ["mood", "insights"],
  ["sit", "mood"],
  ["journey", "calendar"],
  ["journey", "bookmarks"],
  ["journey", "search"],
  ["journey", "memories"],
  ["journey", "year"],
  ["journey", "letters"],
] as const;

export function slideBetween(from: string, to: string): "up" | "down" | null {
  for (const [start, end] of upwardSlides) {
    if (from === start && to === end) return "up";
    if (from === end && to === start) return "down";
  }
  return null;
}

const overview = ["home", "mood", "journey"];

// Moving to the page on the right pulls the paper to the left and vice versa.
export function paperMotion(from: string, to: string): PageDirection | null {
  const start = overview.indexOf(from);
  const end = overview.indexOf(to);
  if (start < 0 || end < 0 || start === end) return slideBetween(from, to);
  return (start + 1) % overview.length === end ? "left" : "right";
}

export function swipeDirection(
  dx: number,
  dy: number,
  elapsed: number,
  scrollTop: number,
  scrollRange: number,
): PageDirection | null {
  const x = Math.abs(dx);
  const y = Math.abs(dy);
  if (elapsed > 650 || Math.max(x, y) < 56) return null;
  if (x > y * 1.6) return dx < 0 ? "right" : "left";
  if (y <= x * 1.6) return null;
  // Only a gesture that began at an edge can leave a scrollable page.
  if (dy < 0) return scrollTop >= scrollRange - 2 ? "up" : null;
  return scrollTop <= 2 ? "down" : null;
}
