import "fake-indexeddb/auto";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { JournalEntry, WriteResult } from "@/convex/model";
import { type Journal, useJournal } from "@/hooks/journal/context";
import { DemoJournalProvider } from "@/hooks/journal/demo";
import { PrivateJournalProvider } from "@/hooks/journal/private";
import { demoEntries } from "@/lib/journal/demo";
import { readDemoSession } from "@/lib/journal/demo-session";
import { JournalDevice } from "@/lib/journal/device";
import {
  emptyState,
  enqueue,
  pendingWrite,
  updateDraft,
} from "@/lib/journal/queue";

const mutation = vi.fn();
vi.mock("convex/react", () => ({
  useConvex: () => ({ mutation }),
  useConvexConnectionState: () => ({ isWebSocketConnected: true }),
  usePaginatedQuery: () => ({ results: [] }),
  useQuery: () => undefined,
  useMutation: () => vi.fn(),
}));

let device: JournalDevice;
vi.mock("@/lib/journal/tab", () => ({ deviceForTab: () => device }));

let journal: Journal;
function CaptureJournal() {
  journal = useJournal();
  return null;
}

const note: JournalEntry = {
  entryId: "note",
  kind: "note",
  version: 0,
  occurredAt: 1,
  updatedAt: 1,
  timeZone: "UTC",
  title: "",
  body: "first thought",
  answers: [],
};
const newer = { ...note, body: "first thought and another" };

it.each([
  { name: "keeps a newer draft", edit: newer },
  { name: "keeps a newer timestamp", edit: { ...note, updatedAt: 2 } },
  { name: "clears an unchanged draft", edit: null },
])("private save $name when the mutation resolves", async ({ edit }) => {
  device = new JournalDevice("owner", "writer");
  await device.refresh();
  renderToStaticMarkup(
    <PrivateJournalProvider ownerId="owner">
      <CaptureJournal />
    </PrivateJournalProvider>,
  );
  const receipt = Promise.withResolvers<WriteResult>();
  mutation.mockClear().mockReturnValueOnce(receipt.promise);
  await journal.saveDraft(note);
  const saving = journal.save(note);
  expect(mutation).toHaveBeenCalledOnce();
  if (edit) await journal.saveDraft(edit);
  receipt.resolve({ status: "saved", version: 1 });
  await saving;
  expect(device.getSnapshot().state.drafts.map((d) => d.entry)).toEqual(
    edit ? [edit] : [],
  );
});

it("demo save clears only the submitted draft", async () => {
  let stored = "";
  vi.stubGlobal("sessionStorage", {
    setItem: (_key: string, value: string) => {
      stored = value;
    },
  });
  try {
    renderToStaticMarkup(
      <DemoJournalProvider>
        <CaptureJournal />
      </DemoJournalProvider>,
    );
    await journal.saveDraft(newer);
    await journal.save(note);
    expect(readDemoSession(stored).drafts).toEqual([newer]);
    const next = { ...newer, version: 1 };
    await journal.saveDraft(next);
    await journal.save(next);
    expect(readDemoSession(stored).drafts).toEqual([]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("queuing a completed reflection clears its draft with a resume page", () => {
  const saved = demoEntries(new Date("2024-03-10T10:15:00Z")).find(
    (entry) => entry.kind === "daily",
  );
  if (!saved?.reflection) throw new Error("Expected a daily reflection");
  const draft = { ...saved, reflection: { ...saved.reflection, page: 4 } };
  const state = updateDraft(emptyState(), "writer", draft);
  expect(enqueue(state, "writer", pendingWrite(saved, "put")).drafts).toEqual(
    [],
  );
});

it("retains demo bookmarks and letters while editing, and drops bookmarks with their entries", async () => {
  let stored = "";
  vi.stubGlobal("sessionStorage", {
    setItem: (_key: string, value: string) => {
      stored = value;
    },
  });
  try {
    renderToStaticMarkup(
      <DemoJournalProvider>
        <CaptureJournal />
      </DemoJournalProvider>,
    );
    await journal.save(note);
    await journal.setBookmark(note.entryId, true);
    const opensAt = Date.now() + 60_000;
    await journal.sendLetter("The trees grew.", opensAt);
    await journal.save({ ...newer, version: 1 });
    const saved = readDemoSession(stored);
    expect(saved.bookmarks).toEqual([note.entryId]);
    const letter = saved.letters?.[0];
    if (!letter) throw new Error("Missing letter");
    expect(letter).toMatchObject({ opensAt, body: "The trees grew." });
    await journal.remove(note);
    expect(readDemoSession(stored).bookmarks).toEqual([]);
    expect(readDemoSession(stored).letters).toEqual([letter]);
    await journal.removeLetter(letter.id);
    expect(readDemoSession(stored).letters).toEqual([]);
  } finally {
    vi.unstubAllGlobals();
  }
});
