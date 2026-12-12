import { expect, it } from "vitest";
import {
  breathCount,
  canRecord,
  chimes,
  formatDuration,
  initialSettings,
  phaseAt,
  phaseSeconds,
  paces,
  soundFile,
  totalMs,
  validDuration,
} from "@/components/original/breathe/session";

it("adds half a second to timed sessions without changing the selected pace", () => {
  expect(paces.map(phaseSeconds)).toEqual([5, 4, 3]);
  const defaults = initialSettings();
  expect(defaults).toEqual({
    minutes: "3",
    customDuration: false,
    pace: 4,
    chime: "bell",
    chimeTiming: "all",
    volume: 0.3,
  });
  expect(totalMs(defaults)).toBe(185500);
  expect(totalMs({ ...defaults, minutes: "1" })).toBe(65500);
});
it("supports longer timed sessions and no deadline for untimed sessions", () => {
  const defaults = initialSettings();
  expect(validDuration("17")).toBe(true);
  expect(validDuration(null)).toBe(true);
  for (const value of ["", "0", "-1", "1.5", "1e20"]) {
    expect(validDuration(value)).toBe(false);
  }
  expect(totalMs({ ...defaults, minutes: "17" })).toBe(1025500);
  expect(totalMs({ ...defaults, minutes: null })).toBe(Infinity);
});
it("loops the same cues, including both holds beyond the first breath", () => {
  const expected = [
    "get comfortable",
    "inhale",
    "hold",
    "exhale",
    "hold",
    "inhale",
    "hold",
    "exhale",
    "hold",
  ];
  for (const pace of paces) {
    const ms = phaseSeconds(pace) * 1000;
    expect(phaseAt(ms + 499, pace).name).toBe("get comfortable");
    expect(phaseAt(ms + 500, pace).name).toBe("inhale");
    expect(expected.map((_, i) => phaseAt(ms * i + 500, pace).name)).toEqual(
      expected,
    );
    expect(phaseAt(11.5 * ms + 500, pace)).toMatchObject({
      step: 11,
      index: 2,
      name: "exhale",
      durationMs: ms,
      elapsedMs: ms / 2,
    });
    expect(breathCount(ms + 499, pace)).toBe(0);
    expect(breathCount(ms * 5 + 500, pace)).toBe(2);
  }
});
it("recovers each original chime file and handles silent sessions", () => {
  expect(chimes.map(soundFile)).toEqual([
    null,
    "/original/bell.mp3",
    "/original/gong.mp3",
    "/original/bowl.mp3",
    "/original/chime.mp3",
    "/original/wind.mp3",
  ]);
});
it("records a session at the 20-second boundary and preserves the completion timer", () => {
  expect(canRecord(19999)).toBe(false);
  expect(canRecord(20000)).toBe(true);
  expect(formatDuration(20)).toBe("00:20");
  expect(formatDuration(185)).toBe("03:05");
});
