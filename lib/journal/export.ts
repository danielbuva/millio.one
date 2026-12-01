import type { PaginationResult } from "convex/server";
import type { JournalEntry } from "@/convex/model";

export type ExportPage = PaginationResult<JournalEntry> & {
  revision: string | null;
};
export interface ExportArgs {
  expectedOwnerId: string;
  expectedRevision?: string | null;
  paginationOpts: { cursor: string | null; numItems: number };
}

export async function readExport(
  ownerId: string,
  query: (args: ExportArgs) => Promise<ExportPage>,
  active: () => boolean,
): Promise<JournalEntry[]> {
  const result: JournalEntry[] = [];
  let cursor: string | null = null;
  let revision: string | null | undefined;
  for (;;) {
    if (!active()) throw new Error("Reopen your journal to export it.");
    const batch = await query({
      expectedOwnerId: ownerId,
      ...(revision === undefined ? {} : { expectedRevision: revision }),
      paginationOpts: { cursor, numItems: 50 },
    });
    if (!active()) throw new Error("Reopen your journal to export it.");
    if (revision !== undefined && batch.revision !== revision)
      throw new Error("Your journal changed during export. Please try again.");
    revision = batch.revision;
    result.push(...batch.page);
    if (batch.isDone) return result;
    cursor = batch.continueCursor;
  }
}
