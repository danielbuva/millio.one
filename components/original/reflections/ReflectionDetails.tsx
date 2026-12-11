import { originOptions } from "@/lib/journal/classic-catalog";
import { listWords, type ReflectionEntry } from "./ritual";
import catalog from "./mood-responses.json";
import type { ComponentType } from "react";
import OriginCleaning from "@/components/original/icons/origin/Cleaning";
import OriginCreativity from "@/components/original/icons/origin/Creativity";
import OriginDate from "@/components/original/icons/origin/Date";
import OriginFamily from "@/components/original/icons/origin/Family";
import OriginFriends from "@/components/original/icons/origin/Friends";
import OriginFitness from "@/components/original/icons/origin/Fitness";
import OriginEating from "@/components/original/icons/origin/Eating";
import OriginHealth from "@/components/original/icons/origin/Health";
import OriginHelpingOthers from "@/components/original/icons/origin/HelpingOthers";
import OriginMusic from "@/components/original/icons/origin/Music";
import OriginNature from "@/components/original/icons/origin/Nature";
import OriginPartner from "@/components/original/icons/origin/Partner";
import OriginParty from "@/components/original/icons/origin/Party";
import OriginPet from "@/components/original/icons/origin/Pet";
import OriginRelaxing from "@/components/original/icons/origin/Relaxing";
import OriginSelfCare from "@/components/original/icons/origin/SelfCare";
import OriginSpirituality from "@/components/original/icons/origin/Spirituality";
import OriginTimeAlone from "@/components/original/icons/origin/TimeAlone";
import OriginTravel from "@/components/original/icons/origin/Travel";
import OriginWork from "@/components/original/icons/origin/Work";

const originIcons: Record<string, ComponentType<{ active: boolean }>> = {
  work: OriginWork,
  relaxing: OriginRelaxing,
  family: OriginFamily,
  friends: OriginFriends,
  date: OriginDate,
  pet: OriginPet,
  fitness: OriginFitness,
  "self-care": OriginSelfCare,
  partner: OriginPartner,
  travel: OriginTravel,
  nature: OriginNature,
  party: OriginParty,
  music: OriginMusic,
  eating: OriginEating,
  cleaning: OriginCleaning,
  creativity: OriginCreativity,
  spirituality: OriginSpirituality,
  "time alone": OriginTimeAlone,
  "helping others": OriginHelpingOthers,
  health: OriginHealth,
};

export function Origins({
  entry,
  toggle,
}: {
  entry: ReflectionEntry;
  toggle: (value: string) => void;
}) {
  const { description, origin } = entry.reflection;
  const question =
    entry.kind === "daily"
      ? "what's today's main focus?"
      : entry.kind === "nightly"
        ? "which of these might be influencing your feelings?"
        : `what's going on, what's making you feel ${listWords(description)}?`;
  return (
    <div id="origin">
      <h1>{question}</h1>
      <p className="select-up-to d">select up to three</p>
      <div id="origin-options">
        {originOptions.map((name) => {
          const Icon = originIcons[name];
          return (
            <button
              type="button"
              className="origin-option"
              key={name}
              aria-pressed={origin.includes(name)}
              aria-disabled={origin.length === 3 && !origin.includes(name)}
              onClick={() => toggle(name)}
            >
              {Icon && <Icon active={origin.includes(name)} />}
              <span className="origin-name">{name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const responses: Readonly<
  Record<string, { heading: string; paragraphs: string[] }>
> = catalog;
export function ResponsePage({ description }: { description: string[] }) {
  const response = responses[description.at(-1) ?? ""];
  if (!response)
    return (
      <div>
        <h1>{description.at(-1)}</h1>
      </div>
    );
  return (
    <div>
      <h1>{response.heading}</h1>
      {response.paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );
}
