import { expect, it } from "vitest";
import { demoEntries } from "@/lib/journal/demo";
import { readDemoSession } from "@/lib/journal/demo-session";

it("rejects an unrenderable demo date or timezone while accepting unfinished drafts", () => {
  const [entry] = demoEntries(new Date());
  for (const changed of [
    { occurredAt: 1e20 },
    { timeZone: "not-a-zone" },
    { version: -1 },
  ]) {
    expect(() =>
      readDemoSession(
        JSON.stringify({ entries: [{ ...entry, ...changed }], drafts: [] }),
      ),
    ).toThrow();
  }
  const draft = {
    ...entry,
    kind: "mood",
    version: 0,
    answers: [],
    title: "",
    body: "",
  };
  expect(
    readDemoSession(JSON.stringify({ entries: [entry], drafts: [draft] }))
      .drafts,
  ).toEqual([draft]);
});
