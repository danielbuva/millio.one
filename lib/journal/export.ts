import type { PaginationResult } from "convex/server";
import type { JournalEntry } from "@/convex/model";
import type { Letter } from "./letters";

export interface JournalExport {
  entries: JournalEntry[];
  bookmarks: string[];
  letters: Letter[];
}

export type ExportPage = PaginationResult<JournalEntry> & {
  revision: string | null;
};
interface ExportArgs {
  expectedOwnerId: string;
  expectedRevision?: string | null;
  paginationOpts: { cursor: string | null; numItems: number };
}
type PinnedArgs = Required<ExportArgs>;
type ReadPages<T> = (args: PinnedArgs) => Promise<PaginationResult<T>>;
interface ExportQueries {
  entries: (args: ExportArgs) => Promise<ExportPage>;
  bookmarks: ReadPages<string>;
  letters: ReadPages<Letter>;
}

export async function readExport(
  expectedOwnerId: string,
  queries: ExportQueries,
  active: () => boolean,
): Promise<JournalExport> {
  let stopped = false;
  function check() {
    if (stopped || !active())
      throw new Error("Reopen your journal to export it.");
  }
  check();
  const first = await queries.entries({
    expectedOwnerId,
    paginationOpts: { cursor: null, numItems: 50 },
  });
  check();

  // The first entry page pins all three streams, even for an empty journal
  // (null is a real revision). Each query checks it in its read transaction.
  async function pages<T>(read: ReadPages<T>, batch?: PaginationResult<T>) {
    const rows = batch ? [...batch.page] : [];
    while (!batch?.isDone) {
      check();
      batch = await read({
        expectedOwnerId,
        expectedRevision: first.revision,
        paginationOpts: { cursor: batch?.continueCursor ?? null, numItems: 50 },
      });
      check();
      if ("revision" in batch && batch.revision !== first.revision)
        throw new Error(
          "Your journal changed during export. Please try again.",
        );
      rows.push(...batch.page);
    }
    return rows;
  }

  try {
    const [entries, bookmarks, letters] = await Promise.all([
      pages(queries.entries, first),
      pages(queries.bookmarks),
      pages(queries.letters),
    ]);
    check();
    return { entries, bookmarks, letters };
  } finally {
    // If a stream fails, the others must not request another page.
    stopped = true;
  }
}
