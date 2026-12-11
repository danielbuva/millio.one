import type { EntryKind, JournalEntry } from "@/convex/model";

export const kindNames: Record<EntryKind, string> = {
  daily: "Daily reflection",
  nightly: "Nightly reflection",
  mood: "Mood check-in",
  breathing: "Breathing",
  note: "Journal page",
  meditation: "Meditation",
};

export const moodNames = ["Very low", "Low", "Neutral", "Good", "Excellent"];
export const kinds = [
  "daily",
  "nightly",
  "mood",
  "breathing",
  "note",
  "meditation",
] as const;
export const prompts: Record<"daily" | "nightly" | "mood", string[]> = {
  daily: [
    "What deserves your attention today?",
    "What are you grateful for this morning?",
  ],
  nightly: [
    "What stayed with you today?",
    "What would you like to leave here tonight?",
  ],
  mood: [
    "What brought this feeling on?",
    "What are you grateful for right now?",
  ],
};

export function newEntry(kind: EntryKind): JournalEntry {
  const now = Date.now();
  return {
    entryId: crypto.randomUUID(),
    version: 0,
    updatedAt: now,
    kind,
    occurredAt: now,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    title: "",
    body: "",
    answers:
      kind === "breathing" || kind === "note" || kind === "meditation"
        ? []
        : prompts[kind].map((prompt) => ({ prompt, response: "" })),
  };
}

export function displayTitle(entry: JournalEntry) {
  return (
    entry.title.trim() ||
    (entry.kind === "mood" && entry.mood
      ? `Feeling ${moodNames[entry.mood - 1]?.toLowerCase()}`
      : kindNames[entry.kind])
  );
}

export function firstLine(entry: JournalEntry) {
  return (
    entry.body.trim() ||
    entry.answers.find((answer) => answer.response.trim())?.response ||
    (entry.kind === "breathing" || entry.kind === "meditation"
      ? formatSession(entry.durationSeconds ?? 0)
      : kindNames[entry.kind])
  );
}

export function formatSession(seconds: number) {
  const rounded = Math.max(0, Math.floor(seconds));
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
}

export function entryDate(
  entry: Pick<JournalEntry, "occurredAt" | "timeZone">,
  options: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: entry.timeZone,
  }).format(entry.occurredAt);
}

export function hasContent(entry: JournalEntry) {
  return Boolean(
    entry.title.trim() ||
      entry.body.trim() ||
      entry.answers.some((answer) => answer.response.trim()) ||
      entry.mood ||
      entry.durationSeconds,
  );
}

export function goTo(fragment: string) {
  window.location.hash = fragment;
}
