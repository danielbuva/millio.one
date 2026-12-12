import { expect, it, vi } from "vitest";
import { demoEntries } from "@/lib/journal/demo";
import { type ExportPage, readExport } from "@/lib/journal/export";

const [entry] = demoEntries(new Date(2025, 0, 1));
const first: ExportPage = {
  page: [entry],
  isDone: false,
  continueCursor: "next",
  revision: "1",
};
const done = { page: [], continueCursor: "", isDone: true };
const empty = async () => done;
const initial = {
  expectedOwnerId: "owner",
  paginationOpts: { cursor: null, numItems: 50 },
};

it("pins all three paginated streams to the initial export revision", async () => {
  const letter = { id: "letter", createdAt: 1, opensAt: 2 };
  const entries = vi
    .fn()
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce({ ...done, revision: "1" });
  const bookmarks = vi
    .fn()
    .mockResolvedValueOnce({
      page: [entry.entryId],
      continueCursor: "mark",
      isDone: false,
    })
    .mockResolvedValueOnce(done);
  const letters = vi
    .fn()
    .mockResolvedValueOnce({
      page: [letter],
      continueCursor: "mail",
      isDone: false,
    })
    .mockResolvedValueOnce(done);
  expect(
    await readExport("owner", { entries, bookmarks, letters }, () => true),
  ).toEqual({
    entries: [entry],
    bookmarks: [entry.entryId],
    letters: [letter],
  });
  const next = (cursor: string | null) => ({
    expectedOwnerId: "owner",
    expectedRevision: "1",
    paginationOpts: { cursor, numItems: 50 },
  });
  expect(entries.mock.calls).toEqual([[initial], [next("next")]]);
  expect(bookmarks.mock.calls).toEqual([[next(null)], [next("mark")]]);
  expect(letters.mock.calls).toEqual([[next(null)], [next("mail")]]);
});

it("sends an explicit null revision when there are no prior writes", async () => {
  const entries = async () => ({ ...done, revision: null });
  const bookmarks = vi.fn(empty);
  const letters = vi.fn(empty);
  await readExport("owner", { entries, bookmarks, letters }, () => true);
  for (const query of [bookmarks, letters])
    expect(query).toHaveBeenCalledWith({ ...initial, expectedRevision: null });
});

it("abandons the partial export when the entry revision changes", async () => {
  const entries = vi
    .fn()
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce({ ...first, revision: "2", isDone: true });
  await expect(
    readExport(
      "owner",
      { entries, bookmarks: empty, letters: empty },
      () => true,
    ),
  ).rejects.toThrow("changed");
});

it("stops other streams when a keepsake page rejects the revision", async () => {
  const entries = async () => ({ ...first, isDone: true });
  const bookmarks = vi
    .fn()
    .mockResolvedValueOnce({ ...done, isDone: false })
    .mockRejectedValueOnce(new Error("EXPORT_CHANGED"));
  let finish = () => {};
  const letters = vi.fn(
    () =>
      new Promise<typeof done>((resolve) => {
        finish = () => resolve({ ...done, isDone: false });
      }),
  );
  await expect(
    readExport("owner", { entries, bookmarks, letters }, () => true),
  ).rejects.toThrow("EXPORT_CHANGED");
  finish();
  await Promise.resolve();
  expect(letters).toHaveBeenCalledTimes(1);
});

it("never returns a page after the account was switched", async () => {
  let active = true;
  const entries = async () => ({ ...first, isDone: true });
  const letters = async () => {
    active = false;
    return done;
  };
  await expect(
    readExport("owner", { entries, bookmarks: empty, letters }, () => active),
  ).rejects.toThrow("Reopen");
});
