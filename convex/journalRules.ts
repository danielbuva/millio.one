import { validContent } from "../lib/journal/content";
import { archivedDetails } from "../lib/journal/reflection-data";
import { ConvexError } from "convex/values";
import type { PaginationOptions } from "convex/server";
import type { Doc } from "./_generated/dataModel";
import type { EntryContent, JournalEntry, JournalWrite } from "./model";

function invalid(): never {
  throw new ConvexError("INVALID_ENTRY");
}

export function checkId(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) invalid();
}

export function checkContent(entry: EntryContent) {
  if (!validContent(entry)) invalid();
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
