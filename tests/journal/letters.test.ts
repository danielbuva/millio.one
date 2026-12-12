import { expect, it, vi } from "vitest";
import {
  sealLetter,
  type LetterDesk,
} from "@/components/original/features/Letters";

const draft = { body: "Bring the sketchbook.", date: "2099-02-01" };

it("keeps a slow send locked when returning to the same letter desk", async () => {
  let desk: LetterDesk = { draft };
  const update = (next: LetterDesk) => {
    desk = next;
  };
  const pending = Promise.withResolvers<void>();
  const send = vi.fn(() => pending.promise);
  const first = sealLetter(desk, update, send);
  expect(desk).toEqual({ draft, busy: true });
  // A new page reads the book's pending state and cannot submit twice.
  await sealLetter(desk, update, send);
  expect(send).toHaveBeenCalledTimes(1);
  pending.resolve();
  await first;
  expect(desk).toEqual({ message: new Date("2099-02-01T00:00:00").getTime() });
});

it("preserves the draft and allows retry when a seal fails off-page", async () => {
  let desk: LetterDesk = { draft };
  const update = (next: LetterDesk) => {
    desk = next;
  };
  await sealLetter(desk, update, async () => {
    throw new Error("offline");
  });
  expect(desk.draft).toEqual(draft);
  expect(desk.busy).toBeFalsy();
  expect(desk.error).toContain("try again");
  await sealLetter(desk, update, async () => {});
  expect(desk.draft).toBeUndefined();
  expect(desk.message).toBeTruthy();
});
