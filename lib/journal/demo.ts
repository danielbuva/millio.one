import type { EntryKind, JournalEntry } from "@/convex/model";

const memories: ReadonlyArray<[number, EntryKind, string, string, number?]> = [
  [
    0,
    "daily",
    "Before the day begins",
    "I opened the kitchen window while the kettle warmed. Today I want to leave a little space between things.",
  ],
  [
    1,
    "mood",
    "A little lighter",
    "Walked the long way home and called an old friend.",
    4,
  ],
  [
    2,
    "nightly",
    "A table for three",
    "We stayed at the table after the plates were cleared. I'm glad I put my phone in the other room.",
  ],
  [
    3,
    "mood",
    "Quiet company",
    "Read beside a friend at the library. We barely spoke and it was exactly enough.",
    5,
  ],
  [4, "breathing", "A pause between meetings", ""],
  [
    5,
    "mood",
    "A slow start",
    "The rain made it hard to get out the door. Taking it one thing at a time helped.",
    2,
  ],
  [
    7,
    "daily",
    "A small intention",
    "Listen to the whole story before deciding what to say.",
  ],
  [
    8,
    "mood",
    "Settling in",
    "The new route to the station is starting to feel familiar.",
    3,
  ],
  [
    10,
    "nightly",
    "Something worth keeping",
    "The light on the buildings this evening looked like apricot jam. I wanted to remember that.",
  ],
  [12, "mood", "Room to breathe", "An afternoon with no plans.", 4],
  [
    15,
    "mood",
    "Out of step",
    "Too many errands all at once. Tomorrow I'll try a shorter list.",
    2,
  ],
  [18, "breathing", "A quiet minute", ""],
  [
    21,
    "mood",
    "Back at the park",
    "The first lap was slow. The second felt easier.",
    4,
  ],
  [
    25,
    "daily",
    "Make room for practice",
    "A page in the sketchbook, even if the lines come out crooked.",
  ],
  [
    27,
    "mood",
    "Good news from home",
    "I kept thinking about the message my sister sent.",
    5,
  ],
];

export function demoEntries(now: Date): JournalEntry[] {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return memories.map(([days, kind, title, body, mood], i) => {
    const date = new Date(now);
    date.setDate(date.getDate() - days);
    if (days) date.setHours(kind === "nightly" ? 20 : 9, 12 + i, 0, 0);
    else date.setMinutes(Math.max(0, date.getMinutes() - 1));
    const occurredAt = date.getTime();
    return {
      entryId: `demo-${i + 1}`,
      version: 1,
      updatedAt: occurredAt,
      occurredAt,
      timeZone,
      kind,
      title,
      body,
      answers:
        kind === "daily"
          ? [
              {
                prompt: "What would you like to make time for?",
                response: i
                  ? "A little practice before breakfast."
                  : "A walk outside before I open my inbox.",
              },
            ]
          : kind === "nightly"
            ? [
                {
                  prompt: "What are you grateful for tonight?",
                  response: "Someone who made time for me.",
                },
              ]
            : [],
      ...(mood === undefined ? {} : { mood }),
      ...(kind === "breathing" ? { durationSeconds: 60, paceSeconds: 4 } : {}),
    };
  });
}
