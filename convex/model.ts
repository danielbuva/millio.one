import { type Infer, v } from "convex/values";

export const entryKind = v.union(
  v.literal("daily"),
  v.literal("nightly"),
  v.literal("mood"),
  v.literal("breathing"),
);
export const entryContent = v.object({
  kind: entryKind,
  occurredAt: v.number(),
  timeZone: v.string(),
  title: v.string(),
  body: v.string(),
  answers: v.array(v.object({ prompt: v.string(), response: v.string() })),
  mood: v.optional(v.number()),
  durationSeconds: v.optional(v.number()),
  paceSeconds: v.optional(v.number()),
});
export const journalEntry = entryContent.extend({
  entryId: v.string(),
  version: v.number(),
  updatedAt: v.number(),
  legacy: v.optional(v.string()),
});
export const journalWrite = v.object({
  expectedOwnerId: v.optional(v.string()),
  operationId: v.string(),
  entryId: v.string(),
  baseVersion: v.number(),
  change: v.union(
    v.object({ type: v.literal("put"), entry: entryContent }),
    v.object({ type: v.literal("delete") }),
  ),
});
export const writeResult = v.union(
  v.object({ status: v.literal("saved"), version: v.number() }),
  v.object({
    status: v.literal("conflict"),
    current: v.union(journalEntry, v.null()),
  }),
);

export type EntryKind = Infer<typeof entryKind>;
export type EntryContent = Infer<typeof entryContent>;
export type JournalEntry = Infer<typeof journalEntry>;
export type JournalWrite = Infer<typeof journalWrite>;
export type WriteResult = Infer<typeof writeResult>;

export function buildSearchText(entry: EntryContent) {
  return [
    entry.title,
    entry.body,
    ...entry.answers.flatMap(({ prompt, response }) => [prompt, response]),
  ]
    .filter(Boolean)
    .join("\n");
}
