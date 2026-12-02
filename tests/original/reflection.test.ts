import { describe, expect, it } from "vitest";
import {
  chooseItem,
  dateTag,
  initReflection,
  listWords,
  steps,
  validStep,
} from "@/components/original/reflections/ritual";
import catalog from "@/components/original/reflections/mood-responses.json";
import {
  descriptionGroups,
  gratitudePrompts,
  originOptions,
  originPrompt,
} from "@/lib/journal/classic-catalog";

describe("the original guided pages", () => {
  it("retains every page in order, including the optional readiness and breathing questions", () => {
    expect(steps.daily).toEqual([
      "sleep",
      "motivation",
      "origin",
      "first",
      "second",
      "complete",
    ]);
    expect(steps.nightly).toEqual([
      "rest",
      "stress",
      "productive",
      "description",
      "origin",
      "first",
      "second",
      "complete",
    ]);
    expect(steps.mood).toEqual([
      "feeling",
      "description",
      "origin",
      "first",
      "response",
      "second",
      "complete",
      "breathe",
    ]);
  });
  it("uses all original contextual responses and topic questions", () => {
    expect(Object.keys(catalog).sort()).toEqual(
      descriptionGroups.flat().sort(),
    );
    expect(catalog.calm.heading).toBe("calm and collected.");
    for (const origin of originOptions) {
      expect(originPrompt(origin, 0)).toBeTruthy();
      expect(originPrompt(origin, 1)).toBeTruthy();
    }
    expect(gratitudePrompts).toHaveLength(22);
  });
  it("enforces the original rating scale, up-to-three limit and 600-character writing limit", () => {
    let entry = initReflection("mood");
    expect(validStep(entry, "feeling")).toBe(false);
    expect(validStep({ ...entry, mood: 1 }, "feeling")).toBe(true);
    for (const option of ["friends", "nature", "family", "work"])
      entry = chooseItem(entry, "origin", option);
    expect(entry.reflection.origin).toEqual(["friends", "nature", "family"]);
    entry = chooseItem(entry, "description", "calm");
    expect(entry.answers[0].prompt).toBe(
      "Think how friends, nature, and family is bringing the feeling of being calm",
    );
    expect(listWords(["work", "friends"])).toBe("work and friends");
    expect(validStep(entry, "first")).toBe(false);
    entry.answers[0].response = "a".repeat(600);
    expect(validStep(entry, "first")).toBe(true);
    entry.answers[0].response += "b";
    expect(validStep(entry, "first")).toBe(false);
  });
  it("retains prompt snapshots, version, page, extra answers and historical prose when reopening", () => {
    const first = chooseItem(initReflection("daily"), "origin", "work");
    first.answers[0] = {
      prompt: "An archived question?",
      response: "History.",
    };
    first.answers.push({ prompt: "Another response?", response: "Also here." });
    const expected = {
      ...first,
      version: 4,
      body: "an earlier freeform note",
      reflection: { ...first.reflection, page: 3 },
    };
    expect(initReflection("daily", expected)).toEqual(expected);
    const revised = chooseItem(expected, "origin", "nature");
    expect(revised.answers[0]).toEqual({
      prompt: originPrompt("nature", 0),
      response: "History.",
    });
    expect(revised.answers.slice(1)).toEqual(expected.answers.slice(1));
  });
  it("formats the check-in date in the entry’s recorded time zone across midnight", () => {
    const entry = {
      ...initReflection("mood"),
      timeZone: "America/Los_Angeles",
      occurredAt: Date.parse("2023-08-20T06:10:00Z"),
    };
    expect(dateTag(entry)).toMatch(/August 19 at 11:10\s?pm/);
  });
});
