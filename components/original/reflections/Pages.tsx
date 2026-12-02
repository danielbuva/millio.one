import { useEffect, useState } from "react";
import YesNo from "@/components/original/icons/YesNo";
import catalog from "./mood-responses.json";
import type { ReflectionEntry } from "./ritual";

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

export function WritePage({
  entry,
  index,
  write,
  flush,
}: {
  entry: ReflectionEntry;
  index: 0 | 1;
  write: (text: string) => void;
  flush: () => void;
}) {
  const item = entry.answers[index];
  const length = item.response.length;
  return (
    <div className="ritual-writing">
      <h1 id="ritual-prompt">{item.prompt}</h1>
      <textarea
        aria-labelledby="ritual-prompt"
        aria-invalid={length > 600}
        aria-describedby={length >= 550 ? "ritual-limit" : undefined}
        value={item.response}
        onBlur={flush}
        placeholder="start writing..."
        onChange={(event) => write(event.currentTarget.value)}
      />
      <p
        id="ritual-limit"
        className={
          length > 600
            ? "over-limit"
            : length < 550
              ? "counter-hidden"
              : undefined
        }
      >
        {length}/600
      </p>
    </div>
  );
}

export function Completion({
  entry,
  answer,
}: {
  entry: ReflectionEntry;
  answer: (value: boolean) => void;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShow(true), 50);
    return () => clearTimeout(timer);
  }, []);
  if (entry.kind === "mood")
    return (
      <div>
        <h1>good job!</h1>
        <p>you completed a mood check-in</p>
      </div>
    );
  const morning = entry.kind === "daily";
  return (
    <div className="last-page">
      <h1>good job!</h1>
      <p>
        you completed your{" "}
        {morning ? "morning preparation" : "evening reflection"}.
      </p>
      <div className={`prepared-container${show ? " show" : ""}`}>
        <p>do you feel prepared for your {morning ? "day" : "night"}?</p>
        <YesNo
          activeNo={entry.reflection.prepared === false}
          activeYes={entry.reflection.prepared === true}
          center
          onNo={() => answer(false)}
          onYes={() => answer(true)}
        />
      </div>
    </div>
  );
}

export function BreatheOffer({
  decline,
  accept,
}: {
  decline: () => void;
  accept: () => void;
}) {
  return (
    <div className="breathe-question">
      <h1 className="question-header">
        would you like to do a breathing exercise?
      </h1>
      <YesNo center onYes={accept} onNo={decline} />
    </div>
  );
}
