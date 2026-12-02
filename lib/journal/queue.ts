import type {
  EntryContent,
  JournalEntry,
  JournalWrite,
  WriteResult,
} from "@/convex/model";

export interface Draft {
  writer: string;
  entry: JournalEntry;
}

export interface PendingWrite {
  request: JournalWrite;
  mine: JournalEntry;
  // Presence, including a null value, means the server has reported a conflict.
  conflict?: JournalEntry | null;
}

export interface LocalState {
  drafts: Draft[];
  queue: PendingWrite[];
}

export const emptyState = (): LocalState => ({ drafts: [], queue: [] });

export function contentOf(entry: JournalEntry): EntryContent {
  const {
    kind,
    occurredAt,
    timeZone,
    title,
    body,
    answers,
    mood,
    durationSeconds,
    paceSeconds,
    breathsPerMinute,
    reflection,
  } = entry;
  return {
    kind,
    occurredAt,
    timeZone,
    title,
    body,
    answers,
    ...(mood === undefined ? {} : { mood }),
    ...(durationSeconds === undefined ? {} : { durationSeconds }),
    ...(paceSeconds === undefined ? {} : { paceSeconds }),
    ...(breathsPerMinute === undefined ? {} : { breathsPerMinute }),
    ...(reflection === undefined ? {} : { reflection }),
  };
}

export function pendingWrite(
  entry: JournalEntry,
  type: "put" | "delete",
): PendingWrite {
  return {
    request: {
      operationId: crypto.randomUUID(),
      entryId: entry.entryId,
      baseVersion: entry.version,
      change: type === "put" ? { type, entry: contentOf(entry) } : { type },
    },
    mine: entry,
  };
}

export function updateDraft(
  state: LocalState,
  writer: string,
  entry: JournalEntry,
  restored?: JournalEntry,
): LocalState {
  return {
    ...state,
    drafts: [
      { writer, entry },
      ...state.drafts.filter(
        (d) =>
          d.entry.entryId !== entry.entryId ||
          (d.writer !== writer &&
            (!restored ||
              JSON.stringify(d.entry) !== JSON.stringify(restored))),
      ),
    ],
  };
}

// Only remove the editor's own draft or an identical draft explicitly restored
// from another tab. An independent in-progress edit remains recoverable.
export function dropDraft(
  state: LocalState,
  writer: string,
  entry: JournalEntry,
  restored = entry,
): LocalState {
  return {
    ...state,
    drafts: state.drafts.filter(
      (d) =>
        d.entry.entryId !== entry.entryId ||
        (d.writer !== writer &&
          JSON.stringify(d.entry) !== JSON.stringify(restored)),
    ),
  };
}

export function visibleDrafts(
  state: LocalState,
  writer: string,
): JournalEntry[] {
  const unique = new Map<string, JournalEntry>();
  for (const draft of [...state.drafts].reverse())
    unique.set(draft.entry.entryId, draft.entry);
  for (const draft of state.drafts)
    if (draft.writer === writer) unique.set(draft.entry.entryId, draft.entry);
  return [...unique.values()];
}

export function enqueue(
  state: LocalState,
  writer: string,
  op: PendingWrite,
  restored?: JournalEntry,
): LocalState {
  const next = dropDraft(state, writer, op.mine, restored);
  const blocked = next.queue.find(
    (x) => x.request.entryId === op.request.entryId && x.conflict !== undefined,
  );
  return {
    ...next,
    queue: [
      ...next.queue,
      blocked ? { ...op, conflict: blocked.conflict } : op,
    ],
  };
}

export function nextWrite(state: LocalState): PendingWrite | undefined {
  const blocked = new Set(
    state.queue
      .filter((x) => x.conflict !== undefined)
      .map((x) => x.request.entryId),
  );
  return state.queue.find((x) => !blocked.has(x.request.entryId));
}

export function acknowledge(
  state: LocalState,
  operationId: string,
  result: WriteResult,
): LocalState {
  if (result.status === "saved")
    return {
      ...state,
      queue: state.queue.filter((x) => x.request.operationId !== operationId),
    };
  const rejected = state.queue.find(
    (x) => x.request.operationId === operationId,
  );
  return {
    ...state,
    queue: state.queue.map((x) =>
      x.request.entryId === rejected?.request.entryId
        ? { ...x, conflict: result.current }
        : x,
    ),
  };
}

export function resolveConflict(
  state: LocalState,
  operationId: string,
  copyId?: string,
): LocalState {
  const conflict = state.queue.find(
    (x) => x.request.operationId === operationId && x.conflict !== undefined,
  );
  if (!conflict) return state;
  // Resolve one immutable write at a time. A newer queued edit might contain
  // different text, so it must receive its own version check and decision.
  const queue = state.queue.filter((x) => x !== conflict);
  if (copyId)
    queue.push(
      pendingWrite({ ...conflict.mine, entryId: copyId, version: 0 }, "put"),
    );
  return { ...state, queue };
}

export function overlay(
  entries: JournalEntry[],
  queue: PendingWrite[],
  keep: (entry: JournalEntry) => boolean = () => true,
): JournalEntry[] {
  const result = new Map(entries.map((entry) => [entry.entryId, entry]));
  for (const { request, mine, conflict } of queue) {
    if (conflict !== undefined) continue;
    if (request.change.type === "delete" || !keep(mine))
      result.delete(request.entryId);
    else
      result.set(request.entryId, {
        ...mine,
        version: request.baseVersion + 1,
      });
  }
  return [...result.values()].sort(
    (a, b) => b.occurredAt - a.occurredAt || a.entryId.localeCompare(b.entryId),
  );
}

export function matches(
  entry: JournalEntry,
  text: string,
  kind?: string,
): boolean {
  if (kind && entry.kind !== kind) return false;
  const words = text.trim().toLocaleLowerCase().split(/\s+/);
  const fields = [
    entry.title,
    entry.body,
    ...(entry.reflection?.origin ?? []),
    ...(entry.reflection?.description ?? []),
    ...entry.answers.flatMap((a) => [a.prompt, a.response]),
  ]
    .join(" ")
    .toLocaleLowerCase();
  return words.every((word) => fields.includes(word));
}
