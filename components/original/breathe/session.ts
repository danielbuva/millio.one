import { phaseSeconds } from "@/lib/journal/reflection-data";

export const paces = [3, 4, 5] as const;
export type Pace = (typeof paces)[number];
export const minutes = [1, 2, 3] as const;
export const volumeSteps = 20;
const settlingDelayMs = 500;
const timedAllowanceMs = 5000 + settlingDelayMs;
export const closingPrompt = {
  step: 6,
  visibleMs: 1200,
  text: "it's okay to close your eyes.",
} as const;
export const maxTimedMinutes = Math.floor(
  (Number.MAX_SAFE_INTEGER - timedAllowanceMs) / 60000,
);
export const chimesBeforeGong = ["none", "bell"] as const;
export const chimesAfterGong = ["bowl", "chime", "wind"] as const;
export const chimes = [
  ...chimesBeforeGong,
  "gong",
  ...chimesAfterGong,
] as const;
export type Chime = (typeof chimes)[number];
export const chimeTimings = [
  ["all", "every phase"],
  ["breaths", "inhale / exhale only"],
] as const;
type ChimeTiming = (typeof chimeTimings)[number][0];

export interface BreathSettings {
  pace: Pace;
  minutes: string | null;
  customDuration: boolean;
  chime: Chime;
  chimeTiming: ChimeTiming;
  volume: number;
}

export const gongLabel =
  "copper-plated aluminium, 26cm diameter, and 16cm deep singing bowl struck with a felt-tipped mallet.";
export { phaseSeconds } from "@/lib/journal/reflection-data";
export function validDuration(minutes: BreathSettings["minutes"]) {
  if (minutes === null) return true;
  const count = Number(minutes);
  return Number.isInteger(count) && count >= 1 && count <= maxTimedMinutes;
}

export const totalMs = ({ minutes }: BreathSettings) =>
  minutes === null ? Infinity : Number(minutes) * 60000 + timedAllowanceMs;
export const canRecord = (elapsedMs: number) => elapsedMs >= 20000;

export function soundFile(chime: Chime) {
  return chime === "none"
    ? null
    : `/original/${chime}.${chime === "gong" ? "wav" : "mp3"}`;
}

export function initialSettings(pace?: number): BreathSettings {
  return {
    pace: pace === 3 || pace === 5 ? pace : 4,
    minutes: "3",
    customDuration: false,
    chime: "bell",
    chimeTiming: "all",
    volume: 0.3,
  };
}

const phaseNames = ["inhale", "hold", "exhale", "hold"] as const;
export function phaseAt(ms: number, pace: Pace) {
  const length = phaseSeconds(pace) * 1000;
  const pacedMs = Math.max(0, ms - settlingDelayMs);
  const step = Math.floor(pacedMs / length);
  const index = step === 0 ? -1 : (step - 1) % 4;
  return {
    step,
    index,
    name: step === 0 ? "get comfortable" : phaseNames[index],
    durationMs: step === 0 ? length + settlingDelayMs : length,
    elapsedMs: step === 0 ? ms : pacedMs % length,
  };
}

// The introductory phase is time to settle. Count breaths actually begun by
// the guide, including an unfinished final breath when someone finishes early.
export function breathCount(ms: number, pace: Pace) {
  const { step } = phaseAt(ms, pace);
  return Math.ceil(step / 4);
}

export function formatDuration(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
