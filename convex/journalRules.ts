import {
  archivedDetails,
  completeReflection,
  phaseSeconds,
} from "../lib/journal/reflection-data";
import { ConvexError } from "convex/values";
import type { PaginationOptions } from "convex/server";
import type { Doc } from "./_generated/dataModel";
import {
  buildSearchText,
  type EntryContent,
  type JournalEntry,
  type JournalWrite,
} from "./model";

function invalid(): never {
  throw new ConvexError("INVALID_ENTRY");
}

export function checkId(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) invalid();
}

export function checkContent(entry: EntryContent) {
  if (
    !Number.isSafeInteger(entry.occurredAt) ||
    Math.abs(entry.occurredAt) > 8_640_000_000_000_000 ||
    entry.timeZone.length > 100 ||
    !entry.timeZone ||
    entry.title.length > 160 ||
    entry.body.length > 20_000 ||
    entry.answers.length > 20 ||
    entry.answers.some(
      (a) => a.prompt.length > 400 || a.response.length > 6_000,
    ) ||
    buildSearchText(entry).length > 64_000
  )
    invalid();
  try {
    new Intl.DateTimeFormat("en", { timeZone: entry.timeZone });
  } catch {
    invalid();
  }
  if (
    (entry.kind === "mood") !== (entry.mood !== undefined) ||
    (entry.mood !== undefined &&
      (!Number.isInteger(entry.mood) || entry.mood < 1 || entry.mood > 5))
  )
    invalid();
  if (entry.reflection && !completeReflection(entry, entry.reflection))
    invalid();
  if (
    entry.breathsPerMinute !== undefined &&
    (entry.kind !== "breathing" ||
      ![3, 4, 5].includes(entry.breathsPerMinute) ||
      entry.paceSeconds !== phaseSeconds(entry.breathsPerMinute))
  )
    invalid();
  if (
    entry.kind === "note" &&
    (!entry.body.trim() || entry.answers.length > 0 || entry.reflection)
  )
    invalid();
  if (entry.kind === "meditation") {
    if (
      !Number.isSafeInteger(entry.durationSeconds) ||
      !entry.durationSeconds ||
      entry.durationSeconds < 1 ||
      entry.durationSeconds > 24 * 60 * 60 ||
      entry.paceSeconds !== undefined ||
      entry.answers.length > 0
    )
      invalid();
  } else if (entry.kind === "breathing") {
    if (
      !Number.isSafeInteger(entry.durationSeconds) ||
      !entry.durationSeconds ||
      entry.durationSeconds < 1 ||
      !entry.paceSeconds ||
      !Number.isFinite(entry.paceSeconds) ||
      entry.paceSeconds <= 0 ||
      entry.paceSeconds > 1800
    )
      invalid();
  } else if (
    entry.durationSeconds !== undefined ||
    entry.paceSeconds !== undefined
  )
    invalid();
}

// Paginated subscriptions can request larger pages through client-managed endCursor. Apply
// read budgets as well as a nominal size limit. A short page can have a continuation cursor.
function boundedLimit(value: number | undefined, ceiling: number): number {
  if (value === undefined) return ceiling;
  if (!Number.isSafeInteger(value) || value < 1) invalid();
  return Math.min(value, ceiling);
}

export function boundedPage(options: PaginationOptions): PaginationOptions {
  return {
    ...options,
    numItems: boundedLimit(options.numItems, 50),
    maximumRowsRead: boundedLimit(options.maximumRowsRead, 50),
    maximumBytesRead: boundedLimit(options.maximumBytesRead, 1_000_000),
  };
}

export function publicEntry(doc: Doc<"entries">): JournalEntry {
  const { _id, _creationTime, ownerId, searchText, ...entry } = doc;
  if (
    entry.legacy === undefined ||
    entry.reflection !== undefined ||
    entry.breathsPerMinute !== undefined
  )
    return entry;
  return { ...entry, ...archivedDetails(entry.kind, entry.legacy) };
}

// Hash the normalized values in a deterministic order, independent of the caller’s key order.
// Receipts contain no prose and remain valid after an entry is revised or deleted.
export async function fingerprint(write: JournalWrite) {
  const value = write.change.type === "put" ? write.change.entry : null;
  const fields = value
    ? [
        value.kind,
        value.occurredAt,
        value.timeZone,
        value.title,
        value.body,
        value.answers.map((a) => [a.prompt, a.response]),
        value.mood,
        value.durationSeconds,
        value.paceSeconds,
      ]
    : null;
  // Preserve the exact 2.0 digest when replaying a previously accepted write.
  // Optional new fields participate as soon as the caller actually supplies them.
  const r = value?.reflection;
  const extended =
    r || value?.breathsPerMinute !== undefined
      ? [
          fields,
          value?.breathsPerMinute,
          r && [
            r.origin,
            r.description,
            r.sleep,
            r.motivation,
            r.rest,
            r.stress,
            r.productive,
            r.prepared,
            r.tyPrompt,
            r.originPromptVersion,
            r.page,
          ],
        ]
      : fields;
  const bytes = new TextEncoder().encode(
    JSON.stringify([write.entryId, write.baseVersion, extended]),
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}
