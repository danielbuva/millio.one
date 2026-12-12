import type { JournalEntry } from "@/convex/model";

export function entryHash(entryId: string) {
  return `entry/${encodeURIComponent(entryId)}`;
}
export function editHash(entryId: string) {
  return `edit/${encodeURIComponent(entryId)}`;
}

// A journey page can format the same zone dozens of times. Reuse only
// the most recent formatter of each kind, never the dates or entry text.
function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  let zone: string | undefined;
  let last: Intl.DateTimeFormat | undefined;
  return (timeZone?: string) => {
    if (timeZone === undefined) return new Intl.DateTimeFormat(locale, options);
    if (!last || zone !== timeZone) {
      last = new Intl.DateTimeFormat(locale, { ...options, timeZone });
      zone = timeZone;
    }
    return last;
  };
}

const day = formatter("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const weekday = formatter("en-US", { weekday: "long" });
const monthDay = formatter("en-US", { month: "long", day: "numeric" });
const time = formatter("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function dayKey(date: number | Date, timeZone?: string) {
  return day(timeZone).format(date);
}

export function dateText(occurredAt: number, timeZone: string, now: Date) {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const key = dayKey(occurredAt, timeZone);
  let relative: string;
  if (key === dayKey(now, timeZone)) relative = "today";
  else if (key === dayKey(yesterday, timeZone)) relative = "yesterday";
  else relative = weekday(timeZone).format(occurredAt).toLowerCase();
  return { relative, date: monthDay(timeZone).format(occurredAt) };
}

export function timeText(entry: JournalEntry) {
  return time(entry.timeZone).format(entry.occurredAt);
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
