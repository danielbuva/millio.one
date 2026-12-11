// The journal turns left and right between home, mood and journey. Features
// sit on a vertical shelf below it: turning down from any journal page opens
// "write", then "sit", then "insights", and the shelf wraps back to the page
// the reader left, just as the horizontal pages wrap.
export const shelf = ["write", "sit", "insights"] as const;
export type ShelfPage = (typeof shelf)[number];

const bookPages = new Set(["home", "mood", "journey"]);

/** 0 for the journal row, 1–3 for the shelf, null for everything else. */
export function shelfLevel(page: string): number | null {
  if (bookPages.has(page)) return 0;
  const index = shelf.indexOf(page as ShelfPage);
  return index < 0 ? null : index + 1;
}

export function isShelfPage(page: string): page is ShelfPage {
  return shelf.includes(page as ShelfPage);
}

/** Which way the view slides when moving between two vertical levels. */
export function slideBetween(from: string, to: string): "up" | "down" | null {
  const a = shelfLevel(from);
  const b = shelfLevel(to);
  if (a === null || b === null || a === b) return null;
  const steps = (b - a + 4) % 4;
  if (steps === 1) return "down";
  if (steps === 3) return "up";
  return b > a ? "down" : "up";
}

/** The neighbouring page above or below, returning to the journal at the ends. */
export function shelfNeighbour(
  page: string,
  side: "up" | "down",
  journalPage: string,
): string {
  const level = shelfLevel(page) ?? 0;
  const next = (level + (side === "down" ? 1 : 3)) % 4;
  return next === 0 ? journalPage : shelf[next - 1];
}
