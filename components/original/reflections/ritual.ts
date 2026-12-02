import type { JournalEntry, ReflectionDetails } from "@/convex/model";
import { gratitudePrompts, originPrompt } from "@/lib/journal/classic-catalog";

export type ReflectionKind = "daily" | "nightly" | "mood";
export type ScaleField =
  | "sleep"
  | "motivation"
  | "rest"
  | "stress"
  | "productive"
  | "feeling";
export type Step =
  | ScaleField
  | "description"
  | "origin"
  | "first"
  | "second"
  | "response"
  | "complete"
  | "breathe";
export type ReflectionEntry = JournalEntry & {
  kind: ReflectionKind;
  reflection: ReflectionDetails;
};
export const steps: Record<ReflectionKind, readonly Step[]> = {
  daily: ["sleep", "motivation", "origin", "first", "second", "complete"],
  nightly: [
    "rest",
    "stress",
    "productive",
    "description",
    "origin",
    "first",
    "second",
    "complete",
  ],
  mood: [
    "feeling",
    "description",
    "origin",
    "first",
    "response",
    "second",
    "complete",
    "breathe",
  ],
};

export const scaleQuestions: Record<ScaleField, string> = {
  sleep: "how was your sleep?",
  motivation: "how motivated are you?",
  rest: "how well rested did you feel today?",
  stress: "how stressful was your day?",
  productive: "how productive did you feel today?",
  feeling: "how are you feeling?",
};

export function initReflection(
  kind: ReflectionKind,
  existing?: JournalEntry,
): ReflectionEntry {
  const now = Date.now();
  const entry = existing ?? {
    kind,
    entryId: crypto.randomUUID(),
    version: 0,
    occurredAt: now,
    updatedAt: now,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    title: "",
    body: "",
    answers: [],
  };
  const detail: ReflectionDetails = {
    ...entry.reflection,
    origin: entry.reflection?.origin ?? [],
    description: entry.reflection?.description ?? [],
  };
  if (kind !== "nightly")
    detail.tyPrompt ??= Math.floor(Math.random() * gratitudePrompts.length);
  if (kind !== "mood")
    detail.originPromptVersion ??= kind === "nightly" ? 1 : 0;
  return {
    ...entry,
    kind,
    reflection: detail,
    answers: [
      entry.answers[0] ?? {
        prompt: kind === "nightly" ? "summarize your day." : "",
        response: "",
      },
      entry.answers[1] ?? {
        prompt:
          kind === "nightly" ? "" : gratitudePrompts[detail.tyPrompt ?? 0],
        response: "",
      },
      ...entry.answers.slice(2),
    ],
  };
}

export function listWords(words: string[]) {
  if (words.length < 2) return words[0] ?? "";
  if (words.length === 2) return words.join(" and ");
  return `${words.slice(0, -1).join(", ")}, and ${words.at(-1)}`;
}

export function chooseItem(
  entry: ReflectionEntry,
  field: "origin" | "description",
  value: string,
): ReflectionEntry {
  const previous = entry.reflection[field];
  if (!previous.includes(value) && previous.length >= 3) return entry;
  const selected = previous.includes(value)
    ? previous.filter((item) => item !== value)
    : [...previous, value];
  const reflection = { ...entry.reflection, [field]: selected };
  const next = { ...entry, reflection };
  if (entry.kind === "mood") {
    return setPrompt(
      next,
      0,
      `Think how ${listWords(reflection.origin)} is bringing the feeling of being ${listWords(reflection.description)}`,
    );
  }
  if (field === "origin") {
    const origin = selected.at(-1);
    const prompt = origin
      ? originPrompt(origin, entry.kind === "daily" ? 0 : 1)
      : "";
    return setPrompt(next, entry.kind === "daily" ? 0 : 1, prompt);
  }
  return next;
}

function setPrompt(entry: ReflectionEntry, index: number, prompt: string) {
  return {
    ...entry,
    answers: entry.answers.map((item, i) =>
      i === index ? { ...item, prompt } : item,
    ),
  };
}
export function rating(entry: ReflectionEntry, field: ScaleField) {
  return field === "feeling"
    ? entry.mood === undefined
      ? undefined
      : entry.mood - 1
    : entry.reflection[field];
}
export function validStep(entry: ReflectionEntry, step: Step) {
  switch (step) {
    case "origin":
    case "description":
      return (
        entry.reflection[step].length > 0 && entry.reflection[step].length <= 3
      );
    case "first":
    case "second": {
      const text = entry.answers[step === "first" ? 0 : 1]?.response ?? "";
      return Boolean(text.trim()) && text.length <= 600;
    }
    case "response":
    case "complete":
    case "breathe":
      return true;
    default: {
      const score = rating(entry, step);
      return (
        score !== undefined &&
        Number.isInteger(score) &&
        score >= 0 &&
        score < 5
      );
    }
  }
}
export function dateTag(entry: JournalEntry) {
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: entry.timeZone,
    month: "long",
    day: "numeric",
  }).format(entry.occurredAt);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: entry.timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(entry.occurredAt);
  return `${date} at ${time.toLowerCase()}`;
}
