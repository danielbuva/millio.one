import type { EntryContent } from "../../convex/model";
import { completeReflection, phaseSeconds } from "./reflection-data";

export function buildSearchText(entry: EntryContent) {
  return [
    entry.title,
    entry.body,
    ...(entry.reflection?.origin ?? []),
    ...(entry.reflection?.description ?? []),
    ...entry.answers.flatMap(({ prompt, response }) => [prompt, response]),
  ]
    .filter(Boolean)
    .join("\n");
}

export function validContent(entry: EntryContent) {
  if (
    !Number.isSafeInteger(entry.occurredAt) ||
    Math.abs(entry.occurredAt) > 8_640_000_000_000_000 ||
    entry.timeZone.length > 100 ||
    !entry.timeZone ||
    entry.title.length > 160 ||
    entry.body.length > 20_000 ||
    entry.answers.length > 20 ||
    entry.answers.some(
      (a) => a.prompt.length > 400 || a.response.length > 6_000,
    ) ||
    buildSearchText(entry).length > 64_000
  )
    return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: entry.timeZone });
  } catch {
    return false;
  }
  if (
    (entry.kind === "mood") !== (entry.mood !== undefined) ||
    (entry.mood !== undefined &&
      (!Number.isInteger(entry.mood) || entry.mood < 1 || entry.mood > 5))
  )
    return false;
  if (entry.reflection && !completeReflection(entry, entry.reflection))
    return false;
  if (
    entry.breathsPerMinute !== undefined &&
    (entry.kind !== "breathing" ||
      ![3, 4, 5].includes(entry.breathsPerMinute) ||
      entry.paceSeconds !== phaseSeconds(entry.breathsPerMinute))
  )
    return false;
  if (
    entry.kind === "note" &&
    (!entry.body.trim() || entry.answers.length > 0 || entry.reflection)
  )
    return false;
  if (entry.kind === "meditation") {
    if (
      !Number.isSafeInteger(entry.durationSeconds) ||
      !entry.durationSeconds ||
      entry.durationSeconds < 1 ||
      entry.durationSeconds > 24 * 60 * 60 ||
      entry.paceSeconds !== undefined ||
      entry.answers.length > 0
    )
      return false;
  } else if (entry.kind === "breathing") {
    if (
      !Number.isSafeInteger(entry.durationSeconds) ||
      !entry.durationSeconds ||
      entry.durationSeconds < 1 ||
      !entry.paceSeconds ||
      !Number.isFinite(entry.paceSeconds) ||
      entry.paceSeconds <= 0 ||
      entry.paceSeconds > 1800
    )
      return false;
  } else if (
    entry.durationSeconds !== undefined ||
    entry.paceSeconds !== undefined
  )
    return false;
  return true;
}
