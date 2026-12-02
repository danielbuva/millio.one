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

it("binds every export page to the same owner and serializable revision", async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce({ ...first, page: [], isDone: true });
  expect(await readExport("owner", query, () => true)).toEqual([entry]);
  expect(query.mock.calls).toEqual([
    [
      {
        expectedOwnerId: "owner",
        paginationOpts: { cursor: null, numItems: 50 },
      },
    ],
    [
      {
        expectedOwnerId: "owner",
        expectedRevision: "1",
        paginationOpts: { cursor: "next", numItems: 50 },
      },
    ],
  ]);
});
it("abandons the partial export when the revision changes", async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce({ ...first, revision: "2", isDone: true });
  await expect(readExport("owner", query, () => true)).rejects.toThrow(
    "changed",
  );
});
it("never returns a page after the account was switched", async () => {
  let active = true;
  const query = async () => {
    active = false;
    return { ...first, isDone: true };
  };
  await expect(readExport("owner", query, () => active)).rejects.toThrow(
    "Reopen",
  );
});
