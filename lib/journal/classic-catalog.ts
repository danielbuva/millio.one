// Original question text and grouping from the 2023 seeders and Forms/utils.js at 1233a84.
import context from "./catalog/context.json";
import gratitude from "./catalog/gratitude.json";
import selections from "./catalog/selections.json";

export const originOptions = selections.origins;
export const descriptionGroups = selections.descriptions;
export const gratitudePrompts = gratitude;
const promptsByTopic: Readonly<Record<string, readonly string[]>> = context;

export function originPrompt(origin: string, version: 0 | 1) {
  return Object.hasOwn(promptsByTopic, origin)
    ? promptsByTopic[origin][version]
    : "";
}
