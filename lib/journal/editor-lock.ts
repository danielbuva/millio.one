export const lockName = (owner: string) => `millio-open-editor/${owner}`;

export async function withClosedEditors<T>(
  ownerId: string,
  discard: boolean,
  work: () => Promise<T>,
): Promise<T> {
  if (discard || typeof navigator === "undefined" || !navigator.locks)
    return work();
  return navigator.locks.request(
    lockName(ownerId),
    { mode: "exclusive", ifAvailable: true },
    (lock) => {
      if (!lock)
        throw new Error(
          "Finish drafts in other Millio tabs before signing out.",
        );
      return work();
    },
  );
}
