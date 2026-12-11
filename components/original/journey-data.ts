import type { JournalEntry } from "@/convex/model";

export function entryHash(entryId: string) {
  return `entry/${encodeURIComponent(entryId)}`;
}
export function editHash(entryId: string) {
  return `edit/${encodeURIComponent(entryId)}`;
}

export function dayKey(date: number | Date, timeZone?: string) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).format(date);
}

export function dateText(occurredAt: number, timeZone: string, now: Date) {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const key = dayKey(occurredAt, timeZone);
  let relative: string;
  if (key === dayKey(now, timeZone)) relative = "today";
  else if (key === dayKey(yesterday, timeZone)) relative = "yesterday";
  else
    relative = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone })
      .format(occurredAt)
      .toLowerCase();
  const date = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    timeZone,
  }).format(occurredAt);
  return { relative, date };
}

export function timeText(entry: JournalEntry) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: entry.timeZone,
  }).format(entry.occurredAt);
}

const ritualNames = {
  daily: "morning",
  nightly: "evening",
  mood: "mood",
  breathing: "breathe",
  note: "write",
  meditation: "sit",
} as const;
export function ritualName(entry: JournalEntry) {
  return ritualNames[entry.kind];
}

export function breathCount(entry: JournalEntry) {
  const rate =
    entry.breathsPerMinute ??
    (entry.paceSeconds ? 60 / (4 * entry.paceSeconds) : 4);
  return Math.ceil((rate * (entry.durationSeconds ?? 0)) / 60);
}

export function durationText(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  const parts = [
    minutes ? `${minutes} minute${minutes === 1 ? "" : "s"}` : "",
    remainder ? `${remainder} second${remainder === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  return parts.join(", ") || "0 seconds";
}

export function entryTags(entry: JournalEntry) {
  if (entry.kind === "note" || entry.kind === "meditation") return [];
  const detail = entry.reflection;
  const ratings =
    entry.kind === "daily"
      ? [
          ["sleep", detail?.sleep],
          ["motivation", detail?.motivation],
        ]
      : entry.kind === "nightly"
        ? [
            ["rest", detail?.rest],
            ["stress", detail?.stress],
            ["productive", detail?.productive],
          ]
        : [["feeling", entry.mood !== undefined ? entry.mood - 1 : undefined]];
  const scored = ratings.flatMap(([name, score]) =>
    typeof score === "number" ? [`${name} ${score + 1}/5`] : [],
  );
  return [
    ...new Set([
      ...scored,
      ...(detail?.description ?? []),
      ...(detail?.origin ?? []),
    ]),
  ];
}
