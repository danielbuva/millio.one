import type { JournalEntry } from "@/convex/model";
const optionalFields = {
  daily: [
    "How was your sleep?",
    "How motivated do you feel?",
    "What will you focus on?",
    "Do you feel prepared for the day?",
  ],
  nightly: [
    "How rested did you feel today?",
    "How stressful was your day?",
    "How productive did you feel?",
    "Which feelings showed up?",
    "Do you feel ready for tomorrow?",
  ],
  mood: ["Which words describe this feeling?", "Where did it come from?"],
  breathing: [],
};

export function WritingFields({
  entry,
  change,
}: {
  entry: JournalEntry;
  change: (next: JournalEntry) => void;
}) {
  function answer(index: number, response: string) {
    change({
      ...entry,
      answers: entry.answers.map((item, i) =>
        i === index ? { ...item, response } : item,
      ),
    });
  }
  const additions = optionalFields[entry.kind].filter(
    (prompt) => !entry.answers.some((a) => a.prompt === prompt),
  );
  return (
    <>
      {entry.answers.map((item, index) => (
        <label key={item.prompt} className="j-field">
          <span>{item.prompt}</span>
          <textarea
            rows={3}
            maxLength={6000}
            value={item.response}
            placeholder="Start writing…"
            onChange={(e) => answer(index, e.target.value)}
          />
        </label>
      ))}
      <label className="j-field">
        <span>
          What’s on your mind? <small>Free writing</small>
        </span>
        <textarea
          rows={4}
          maxLength={20000}
          value={entry.body}
          placeholder="A thought, a detail, a few words…"
          onChange={(e) => change({ ...entry, body: e.target.value })}
        />
      </label>
      {additions.length > 0 && (
        <label className="j-field j-add-prompt">
          <span>Add a prompt</span>
          <select
            value=""
            onChange={(event) => {
              const prompt = event.target.value;
              if (additions.includes(prompt))
                change({
                  ...entry,
                  answers: [...entry.answers, { prompt, response: "" }],
                });
            }}
          >
            <option value="">Choose an optional prompt</option>
            {additions.map((prompt) => (
              <option key={prompt}>{prompt}</option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
