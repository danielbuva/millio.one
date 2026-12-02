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
} from "@/components/original/breathe/session";

it("reproduces all three interval lengths and the original settling allowance", () => {
  expect(paces.map(phaseSeconds)).toEqual([5, 4, 3]);
  const defaults = initialSettings();
  expect(defaults).toEqual({ minutes: 3, pace: 4, chime: "bell", volume: 0.3 });
  expect(totalMs(defaults)).toBe(185000);
  expect(totalMs({ ...defaults, minutes: 1 })).toBe(65000);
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
    expect(expected.map((_, i) => phaseAt(ms * i, pace).name)).toEqual(
      expected,
    );
    expect(phaseAt(11.5 * ms, pace)).toMatchObject({
      step: 11,
      index: 2,
      name: "exhale",
      progress: 0.5,
    });
    expect(breathCount(ms - 1, pace)).toBe(0);
    expect(breathCount(ms * 5, pace)).toBe(2);
  }
});
it("recovers each original chime file and handles silent sessions", () => {
  expect(chimes.map(soundFile)).toEqual([
    null,
    "/original/bell.mp3",
    "/original/gong.wav",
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
