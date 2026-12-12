import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { journalEntry } from "./model";

export default defineSchema({
  users: defineTable({
    deleting: v.optional(v.boolean()),
    displayName: v.optional(v.string()),
    muted: v.optional(v.boolean()),
  }),
  moodTotals: defineTable({
    ownerId: v.id("users"),
    count: v.number(),
    sum: v.number(),
    ready: v.boolean(),
    through: v.string(),
    job: v.optional(v.id("_scheduled_functions")),
  }).index("by_ownerId", ["ownerId"]),
  entries: defineTable(
    journalEntry.extend({ ownerId: v.id("users"), searchText: v.string() }),
  )
    .index("by_ownerId_and_entryId", ["ownerId", "entryId"])
    .index("by_ownerId_and_kind_and_entryId", ["ownerId", "kind", "entryId"])
    .index("by_ownerId_and_occurredAt", ["ownerId", "occurredAt"])
    .index("by_ownerId_and_kind_and_occurredAt", [
      "ownerId",
      "kind",
      "occurredAt",
    ])
    .searchIndex("by_text", {
      searchField: "searchText",
      filterFields: ["ownerId", "kind"],
    }),
  bookmarks: defineTable({
    ownerId: v.id("users"),
    entryId: v.string(),
  }).index("by_ownerId_and_entryId", ["ownerId", "entryId"]),
  letters: defineTable({
    ownerId: v.id("users"),
    body: v.string(),
    opensAt: v.number(),
    open: v.boolean(),
  })
    .index("by_ownerId", ["ownerId"])
    .index("by_ownerId_and_open_and_opensAt", ["ownerId", "open", "opensAt"]),
  // One small row per owner, separate from users so a bookmark toggle
  // doesn't invalidate every authenticated query.
  exportRevisions: defineTable({
    ownerId: v.id("users"),
    version: v.number(),
  }).index("by_ownerId", ["ownerId"]),
  writeReceipts: defineTable({
    ownerId: v.id("users"),
    operationId: v.string(),
    entryId: v.string(),
    fingerprint: v.string(),
    version: v.number(),
  })
    .index("by_ownerId", ["ownerId"])
    .index("by_ownerId_and_operationId", ["ownerId", "operationId"])
    .index("by_ownerId_and_entryId", ["ownerId", "entryId"]),
  accountErasures: defineTable({
    ownerId: v.id("users"),
    removedAt: v.number(),
  }).index("by_ownerId", ["ownerId"]),
  entryErasures: defineTable({
    ownerId: v.id("users"),
    entryId: v.string(),
    removedAt: v.number(),
  }).index("by_ownerId_and_entryId", ["ownerId", "entryId"]),
  localTestMail: defineTable({ recipient: v.string(), url: v.string() }).index(
    "by_recipient",
    ["recipient"],
  ),
});
