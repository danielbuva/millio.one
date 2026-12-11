import type { EntryContent, ReflectionDetails } from "../../convex/model";
import selections from "./catalog/selections.json";

// Four additional topics belonged to the original database enum, even though
// the 2023 picker displayed only twenty.
const topics = new Set([
  ...selections.origins,
  "learning",
  "school",
  "gaming",
  "shopping",
]);
const feelings = new Set(selections.descriptions.flat());
const ratings = [
  "sleep",
  "motivation",
  "rest",
  "stress",
  "productive",
] as const;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  );
}
function selected(value: unknown, options: Set<string>): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 3 &&
    value.every((item) => typeof item === "string" && options.has(item)) &&
    new Set(value).size === value.length
  );
}

export function validReflectionDraft(
  value: unknown,
): value is ReflectionDetails {
  if (
    !record(value) ||
    !selected(value.origin, topics) ||
    !selected(value.description, feelings)
  )
    return false;
  return (
    ratings.every(
      (field) => value[field] === undefined || integer(value[field], 0, 4),
    ) &&
    (value.prepared === undefined || typeof value.prepared === "boolean") &&
    (value.page === undefined || integer(value.page, 0, 7)) &&
    (value.tyPrompt === undefined ||
      integer(value.tyPrompt, 0, 2_147_483_647)) &&
    (value.originPromptVersion === undefined ||
      integer(value.originPromptVersion, 0, 1))
  );
}

export function completeReflection(
  entry: EntryContent,
  details: ReflectionDetails,
) {
  if (
    !validReflectionDraft(details) ||
    !details.origin.length ||
    entry.answers.length < 2 ||
    !entry.answers
      .slice(0, 2)
      .every(
        (answer) =>
          answer.prompt.trim() &&
          answer.response.trim() &&
          answer.response.length <= 600,
      )
  )
    return false;

  const morning =
    details.sleep !== undefined && details.motivation !== undefined;
  const noMorning =
    details.sleep === undefined && details.motivation === undefined;
  const evening =
    details.rest !== undefined &&
    details.stress !== undefined &&
    details.productive !== undefined;
  const noEvening =
    details.rest === undefined &&
    details.stress === undefined &&
    details.productive === undefined;
  switch (entry.kind) {
    case "daily":
      return (
        morning &&
        noEvening &&
        !details.description.length &&
        details.tyPrompt !== undefined &&
        details.originPromptVersion === 0 &&
        (details.page ?? 0) <= 5
      );
    case "nightly":
      return (
        evening &&
        noMorning &&
        details.description.length > 0 &&
        details.tyPrompt === undefined &&
        details.originPromptVersion === 1
      );
    case "mood":
      return (
        noMorning &&
        noEvening &&
        details.description.length > 0 &&
        details.tyPrompt !== undefined &&
        details.prepared === undefined &&
        details.originPromptVersion === undefined
      );
    case "breathing":
    case "note":
    case "meditation":
      return false;
  }
}

function archivedSelections(rows: unknown): string[] | null {
  if (!Array.isArray(rows)) return null;
  const values: string[] = [];
  for (const row of rows) {
    if (!record(row) || typeof row.value !== "string") return null;
    values.push(row.value);
  }
  return values;
}

// Imports made before the guided form returned include a lossless source archive.
// Recover just the native controls. The displayed written answers always remain the
// user's current answers, including edits made after the import.
export function archivedDetails(
  kind: EntryContent["kind"],
  archive: string,
): Pick<EntryContent, "reflection" | "breathsPerMinute"> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(archive);
  } catch {
    return {};
  }
  if (!record(parsed) || !record(parsed.row)) return {};
  const row = parsed.row;
  const tables: Partial<Record<EntryContent["kind"], string>> = {
    daily: "DayCheckIns",
    nightly: "NightCheckIns",
    mood: "Moods",
    breathing: "Breathes",
  };
  if (!tables[kind] || parsed.sourceTable !== tables[kind]) return {};
  if (kind === "breathing")
    return integer(row.pace, 3, 5) ? { breathsPerMinute: row.pace } : {};
  const origin = archivedSelections(parsed.origins);
  const description = archivedSelections(parsed.descriptions);
  if (!origin || !description) return {};
  const details: ReflectionDetails = { origin, description };
  for (const field of ratings)
    if (integer(row[field], 0, 4)) details[field] = row[field];
  if (typeof row.prepared === "boolean") details.prepared = row.prepared;
  if (integer(row.tyPrompt, 0, 2_147_483_647)) details.tyPrompt = row.tyPrompt;
  if (kind !== "mood") details.originPromptVersion = kind === "daily" ? 0 : 1;
  return validReflectionDraft(details) ? { reflection: details } : {};
}

export function phaseSeconds(breathsPerMinute: 3 | 4 | 5): 3 | 4 | 5;
export function phaseSeconds(breathsPerMinute: number): 3 | 4 | 5 | undefined;
export function phaseSeconds(breathsPerMinute: number) {
  return breathsPerMinute === 3
    ? 5
    : breathsPerMinute === 4
      ? 4
      : breathsPerMinute === 5
        ? 3
        : undefined;
}
