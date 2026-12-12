import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Insights } from "@/components/original/features/Insights";

const now = new Date("2026-12-11T18:00Z");
const moods = Array.from({ length: 100 }, (_, i) => ({
  entryId: String(i),
  timeZone: "UTC",
  occurredAt: now.getTime() - (100 - i) * 6 * 3600_000,
  mood: (i % 5) + 1,
}));

vi.mock("@/hooks/journal/context", () => ({
  useJournal: () => ({ entries: [], moods, more: false, loading: false }),
}));

it("shares formatted calendar labels between chart and accessible list", () => {
  const day = vi.spyOn(Date.prototype, "toLocaleDateString");
  const format = vi.spyOn(Intl, "DateTimeFormat");
  const html = renderToStaticMarkup(<Insights onDown={() => {}} now={now} />);
  expect(html.match(/<circle/g)).toHaveLength(100);
  expect(html.match(/<li>/g)).toHaveLength(100);
  expect(day.mock.calls.length + format.mock.calls.length).toBeLessThanOrEqual(
    2,
  );
});

it.runIf(process.env.MILLIO_HISTORY_BENCH === "1")(
  "measures local static markup for a full 100 point chart",
  () => {
    const samples: number[] = [];
    for (let i = 0; i < 16; i++) {
      const start = performance.now();
      const html = renderToStaticMarkup(
        <Insights onDown={() => {}} now={now} />,
      );
      if (i) samples.push(performance.now() - start);
      expect(html.match(/<li>/g)).toHaveLength(100);
    }
    samples.sort((a, b) => a - b);
    console.log(
      "100 mood points, static markup, median / p90 / max ms",
      ...[7, 13, 14].map((i) => samples[i].toFixed(3)),
    );
  },
);
