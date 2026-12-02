import { useEffect, useRef } from "react";
import {
  descriptionGroups,
  originOptions,
} from "@/lib/journal/classic-catalog";
import {
  dateTag,
  listWords,
  rating,
  scaleQuestions,
  type ScaleField,
  type ReflectionEntry,
} from "./ritual";
import { levelIcons, feelingIcons, originIcons } from "./icons";

const moodLabels = ["terrible", "bad", "neutral", "good", "excellent"];
export function Scale({
  entry,
  field,
  change,
}: {
  entry: ReflectionEntry;
  field: ScaleField;
  change: (next: ReflectionEntry) => void;
}) {
  const feeling = field === "feeling";
  const selected = rating(entry, field);
  return (
    <div>
      <h1>
        {scaleQuestions[field]}
        {["sleep", "motivation", "stress"].includes(field) && (
          <>
            <br />
            <span aria-hidden="true" className="hidden">
              hi
            </span>
          </>
        )}
      </h1>
      {feeling && (
        <p>
          date: <span className="date-tag">{dateTag(entry)}</span>
        </p>
      )}
      <fieldset className="selection" aria-label={scaleQuestions[field]}>
        {(feeling ? feelingIcons : levelIcons).map((Option, i) => (
          <button
            type="button"
            className="ritual-icon-button"
            key={Option.name}
            aria-label={
              feeling ? `${moodLabels[i]}, ${i + 1} of 5` : `${i + 1} of 5`
            }
            aria-pressed={selected === i}
            onClick={() =>
              change(
                feeling
                  ? { ...entry, mood: i + 1 }
                  : {
                      ...entry,
                      reflection: { ...entry.reflection, [field]: i },
                    },
              )
            }
          >
            <Option active={selected === i} />
          </button>
        ))}
      </fieldset>
    </div>
  );
}

export function Descriptions({
  entry,
  toggle,
}: {
  entry: ReflectionEntry;
  toggle: (value: string) => void;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const feeling = entry.mood;
  useEffect(() => {
    if (feeling)
      scroll.current?.scrollTo(0, [0, 390, 870, 1260, 1470][feeling - 1]);
  }, [feeling]);
  return (
    <div>
      <h1 className="desc-options-header">
        how would you describe how you are feeling?
      </h1>
      <p className="select-up-to d">select up to three</p>
      <div className="desc-options" ref={scroll}>
        {descriptionGroups.map((group) => (
          <div className="desc-container" key={group[0]}>
            {group.map((value) => (
              <button
                key={value}
                type="button"
                className="desc-option"
                aria-pressed={entry.reflection.description.includes(value)}
                aria-disabled={
                  entry.reflection.description.length === 3 &&
                  !entry.reflection.description.includes(value)
                }
                onClick={() => toggle(value)}
              >
                {value}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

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
