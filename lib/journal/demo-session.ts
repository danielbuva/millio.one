import { validReflectionDraft } from "./reflection-data";
import type { JournalEntry } from "@/convex/model";
import { type Letter, validLetter } from "./letters";

export const sessionKey = "millio.demo.tab.v1";
export const draftKey = "millio.demo.drafts.v1";

export type DemoState = {
  revision?: string;
  entries: JournalEntry[];
  drafts: JournalEntry[];
  bookmarks?: string[];
  letters?: Required<Letter>[];
};
function validDate(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    Math.abs(value) <= 8640000000000000
  );
}
function validZone(value: unknown, zones: Set<string>): value is string {
  if (typeof value !== "string" || !value || value.length > 100) return false;
  if (zones.has(value)) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    zones.add(value);
    return true;
  } catch {
    return false;
  }
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validList(
  value: unknown,
  zones: Set<string>,
): value is JournalEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (e: unknown) =>
        record(e) &&
        typeof e.entryId === "string" &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(e.entryId) &&
        typeof e.version === "number" &&
        Number.isSafeInteger(e.version) &&
        e.version >= 0 &&
        validDate(e.occurredAt) &&
        validDate(e.updatedAt) &&
        validZone(e.timeZone, zones) &&
        typeof e.title === "string" &&
        typeof e.body === "string" &&
        [
          "mood",
          "daily",
          "nightly",
          "breathing",
          "note",
          "meditation",
        ].includes(String(e.kind)) &&
        (e.mood === undefined ||
          (typeof e.mood === "number" &&
            Number.isInteger(e.mood) &&
            e.mood >= 1 &&
            e.mood <= 5)) &&
        (e.durationSeconds === undefined ||
          (typeof e.durationSeconds === "number" &&
            Number.isFinite(e.durationSeconds) &&
            e.durationSeconds > 0)) &&
        (e.paceSeconds === undefined ||
          (typeof e.paceSeconds === "number" &&
            Number.isFinite(e.paceSeconds) &&
            e.paceSeconds > 0)) &&
        (e.reflection === undefined || validReflectionDraft(e.reflection)) &&
        (e.breathsPerMinute === undefined ||
          (typeof e.breathsPerMinute === "number" &&
            [3, 4, 5].includes(e.breathsPerMinute))) &&
        Array.isArray(e.answers) &&
        e.answers.every(
          (a: unknown) =>
            record(a) &&
            typeof a.prompt === "string" &&
            typeof a.response === "string",
        ),
    )
  );
}

// A full save commits history and the remaining drafts in one atomic write.
// A revision prevents a stale autosave from reviving a completed or deleted
// draft if the tab closes between setItem and removeItem.
export function writeDemoSession(
  storage: Pick<Storage, "setItem" | "removeItem">,
  state: DemoState,
  autosave = false,
): DemoState {
  if (autosave && state.revision) {
    const { revision, drafts } = state;
    storage.setItem(draftKey, JSON.stringify({ revision, drafts }));
    return state;
  }

  const next = { ...state, revision: crypto.randomUUID() };
  storage.setItem(sessionKey, JSON.stringify(next));
  try {
    storage.removeItem(draftKey);
  } catch {
    // The completed snapshot is already authoritative.
  }
  return next;
}

export function readDemoSession(
  raw: string,
  pending: string | null = null,
): DemoState {
  const data: unknown = JSON.parse(raw);
  // Many entries share a time zone. Only validate each distinct zone once
  // per restoration, without retaining any session data between tabs.
  const zones = new Set<string>();
  if (!record(data) || !validList(data.entries, zones))
    throw new Error("This demo session could not be opened.");
  const { entries, bookmarks = [], letters = [], revision } = data;
  let drafts = data.drafts;
  if (revision !== undefined && typeof revision !== "string")
    throw new Error("This demo session could not be opened.");
  if (revision && pending !== null) {
    const latest: unknown = JSON.parse(pending);
    if (!record(latest) || typeof latest.revision !== "string")
      throw new Error("This demo session could not be opened.");
    if (latest.revision === revision) drafts = latest.drafts;
  }
  if (!validList(drafts, zones))
    throw new Error("This demo session could not be opened.");
  const known =
    Array.isArray(bookmarks) && bookmarks.length
      ? new Set(entries.map((entry) => entry.entryId))
      : null;
  if (
    !Array.isArray(bookmarks) ||
    !bookmarks.every((id) => typeof id === "string" && known?.has(id)) ||
    !Array.isArray(letters) ||
    !letters.every(
      (letter: unknown) =>
        record(letter) &&
        typeof letter.id === "string" &&
        validDate(letter.createdAt) &&
        validDate(letter.opensAt) &&
        typeof letter.body === "string" &&
        validLetter(letter.body, letter.opensAt, letter.createdAt),
    )
  )
    throw new Error("This demo session could not be opened.");
  return { entries, drafts, bookmarks, letters, revision };
}
