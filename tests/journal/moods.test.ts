import { expect, it } from "vitest";
import { demoEntries } from "@/lib/journal/demo";
import { moodHistory } from "@/lib/journal/moods";
import { pendingWrite } from "@/lib/journal/queue";

it("includes queued mood changes offline and excludes other dates or pending deletions", () => {
  const [, original] = demoEntries(new Date());
  const range = {
    from: original.occurredAt,
    to: original.occurredAt + 3600000,
  };
  const edited = { ...original, mood: 1 };
  expect(
    moodHistory(undefined, [original], [pendingWrite(edited, "put")], range),
  ).toMatchObject([{ entryId: original.entryId, mood: 1 }]);
  expect(
    moodHistory(
      undefined,
      [original],
      [pendingWrite(original, "delete")],
      range,
    ),
  ).toEqual([]);
  expect(
    moodHistory(undefined, [{ ...original, occurredAt: range.to }], [], range),
  ).toEqual([]);
});
