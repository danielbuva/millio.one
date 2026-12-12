import type { JournalEntry } from "@/convex/model";

export function entryHash(entryId: string) {
  return `entry/${encodeURIComponent(entryId)}`;
}
export function editHash(entryId: string) {
  return `edit/${encodeURIComponent(entryId)}`;
}

// Reuse formatters across pages and trips. The pool is bounded even for
// imported journals with hundreds of different zones.
function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const zones = new Map<string, Intl.DateTimeFormat>();
  return (timeZone: string) => {
    const known = zones.get(timeZone);
    if (known) return known;
    const next = new Intl.DateTimeFormat(locale, { ...options, timeZone });
    if (zones.size === 4) zones.clear();
    zones.set(timeZone, next);
    return next;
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

export function calendarKey(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function dayKey(date: number | Date, timeZone?: string) {
  if (!timeZone)
    return calendarKey(typeof date === "number" ? new Date(date) : date);
  const format = day(timeZone);
  const iso = format.format(date);
  if (iso.length === 10 && iso[4] === "-" && iso[7] === "-") return iso;
  // Some browsers use a different ordering for en-CA. Keep date queries,
  // groupings and HTML date inputs on the same YYYY-MM-DD keys.
  const parts = format.formatToParts(date);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

export function dayOf(entry: JournalEntry) {
  return dayKey(entry.occurredAt, entry.timeZone);
}

export function groupByDay(entries: JournalEntry[]) {
  const days = new Map<string, JournalEntry[]>();
  for (const entry of entries) {
    const key = dayOf(entry);
    const group = days.get(key);
    if (group) group.push(entry);
    else days.set(key, [entry]);
  }
  return days;
}

export function journeyDates(now: Date) {
  const zones = new Map<string, { today: string; yesterday: string }>();
  return (
    key: string,
    entry: Pick<JournalEntry, "occurredAt" | "timeZone">,
  ) => {
    const { occurredAt, timeZone } = entry;
    let relativeDays = zones.get(timeZone);
    if (!relativeDays) {
      // Subtract a calendar day in the entry's zone. The viewer's clock
      // can change by an hour while the entry's zone stays on standard time.
      const today = dayKey(now, timeZone);
      const prior = new Date(today);
      prior.setUTCDate(prior.getUTCDate() - 1);
      relativeDays = {
        today,
        yesterday: prior.toISOString().slice(0, 10),
      };
      zones.set(timeZone, relativeDays);
    }
    const relative =
      key === relativeDays.today
        ? "today"
        : key === relativeDays.yesterday
          ? "yesterday"
          : weekday(timeZone).format(occurredAt).toLowerCase();
    return { relative, date: monthDay(timeZone).format(occurredAt) };
  };
}

export function dateText(occurredAt: number, timeZone: string, now: Date) {
  return journeyDates(now)(dayKey(occurredAt, timeZone), {
    occurredAt,
    timeZone,
  });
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
