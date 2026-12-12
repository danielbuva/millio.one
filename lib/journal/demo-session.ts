import { validReflectionDraft } from "./reflection-data";
import type { JournalEntry } from "@/convex/model";
import { type Letter, validLetter } from "./letters";

export type DemoState = {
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
function validZone(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validList(value: unknown): value is JournalEntry[] {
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
        validZone(e.timeZone) &&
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

export function readDemoSession(raw: string): DemoState {
  const data: unknown = JSON.parse(raw);
  if (!record(data) || !validList(data.entries) || !validList(data.drafts))
    throw new Error("This demo session could not be opened.");
  const { entries, drafts, bookmarks = [], letters = [] } = data;
  const known = new Set(entries.map((entry) => entry.entryId));
  if (
    !Array.isArray(bookmarks) ||
    !bookmarks.every((id) => typeof id === "string" && known.has(id)) ||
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
  return { entries, drafts, bookmarks, letters };
}
