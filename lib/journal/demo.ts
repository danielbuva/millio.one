import type {
  EntryKind,
  JournalEntry,
  ReflectionDetails,
} from "@/convex/model";
import { gratitudePrompts, originPrompt } from "./classic-catalog";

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

// Each second response belongs to the actual contextual or gratitude question shown.
const scenes: ReadonlyArray<[topic: string, feeling: string, second: string]> =
  [
    ["self-care", "calm", "A walk outside before I open my inbox."],
    [
      "friends",
      "relieved",
      "A friend who answers when I call, even on the walk back from work.",
    ],
    [
      "family",
      "grateful",
      "We all wait for someone to take the last piece of bread. Tonight we shared it.",
    ],
    ["friends", "happy", "The kind of company that leaves room for silence."],
    ["", "", ""],
    [
      "work",
      "worried",
      "A teammate who offered to walk through the first task with me.",
    ],
    [
      "friends",
      "curious",
      "The chance to listen to a story I might otherwise have missed.",
    ],
    ["travel", "unsure", "A familiar bench halfway home."],
    [
      "nature",
      "inspired",
      "There were sparrows on the telephone wire and a pale moon above it.",
    ],
    ["relaxing", "calm", "An afternoon that belonged to nobody's calendar."],
    [
      "work",
      "overwhelmed",
      "The corner shop was still open. I got everything for supper.",
    ],
    ["", "", ""],
    ["fitness", "satisfied", "My legs carried me around the park twice."],
    ["creativity", "motivated", "An hour in my sketchbook and a new pencil."],
    [
      "family",
      "happy",
      "My sister sends me small bits of good news, even from far away.",
    ],
  ];

// Free writing and a quiet sit, so the shelf pages have something to show.
function shelfEntries(now: Date, timeZone: string): JournalEntry[] {
  const at = (days: number, hour: number) => {
    const date = new Date(now);
    date.setDate(date.getDate() - days);
    date.setHours(hour, 40, 0, 0);
    return date.getTime();
  };
  const note = at(2, 22);
  const sit = at(3, 7);
  return [
    {
      entryId: "demo-note-1",
      version: 1,
      updatedAt: note,
      occurredAt: note,
      timeZone,
      kind: "note",
      title: "",
      body: "Couldn't sleep, so I wrote instead. The radiator ticks like a slow clock. I keep thinking about how little of today I'll remember, and how that's fine. Tomorrow: fewer tabs, more windows.",
      answers: [],
    },
    {
      entryId: "demo-sit-1",
      version: 1,
      updatedAt: sit,
      occurredAt: sit,
      timeZone,
      kind: "meditation",
      title: "",
      body: "",
      answers: [],
      durationSeconds: 600,
    },
  ];
}

export function demoEntries(now: Date): JournalEntry[] {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // The guided entries keep their original order; the journal sorts by date.
  return [...guidedEntries(now, timeZone), ...shelfEntries(now, timeZone)];
}

function guidedEntries(now: Date, timeZone: string): JournalEntry[] {
  return memories.map(([days, kind, title, body, mood], i) => {
    const date = new Date(now);
    date.setDate(date.getDate() - Math.max(1, days));
    if (days) date.setHours(kind === "nightly" ? 20 : 9, 12 + i, 0, 0);
    else date.setMinutes(Math.max(0, date.getMinutes() - 1));
    const occurredAt = date.getTime();
    const [topic, feeling, second] = scenes[i];
    const base = {
      entryId: `demo-${i + 1}`,
      version: 1,
      updatedAt: occurredAt,
      occurredAt,
      timeZone,
      kind,
      title,
      body: "",
    };
    if (kind === "breathing")
      return {
        ...base,
        answers: [],
        durationSeconds: 60,
        paceSeconds: 4,
        breathsPerMinute: 4,
      };
    const reflection: ReflectionDetails = {
      origin: [topic],
      description: kind === "daily" ? [] : [feeling],
    };
    if (kind === "daily")
      Object.assign(reflection, {
        sleep: 3,
        motivation: i % 2 ? 2 : 4,
        originPromptVersion: 0,
        prepared: true,
      });
    if (kind === "nightly")
      Object.assign(reflection, {
        rest: 3,
        stress: i % 2,
        productive: 2,
        originPromptVersion: 1,
        prepared: true,
      });
    if (kind !== "nightly") reflection.tyPrompt = 10;
    const prompt1 =
      kind === "daily"
        ? originPrompt(topic, 0)
        : kind === "nightly"
          ? "summarize your day."
          : `Think how ${topic} is bringing the feeling of being ${feeling}`;
    return {
      ...base,
      reflection,
      answers: [
        { prompt: prompt1, response: body },
        {
          prompt:
            kind === "nightly" ? originPrompt(topic, 1) : gratitudePrompts[10],
          response: second,
        },
      ],
      ...(mood === undefined ? {} : { mood }),
    };
  });
}
