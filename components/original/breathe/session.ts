import { phaseSeconds } from "@/lib/journal/reflection-data";

export const paces = [3, 4, 5] as const;
export type Pace = (typeof paces)[number];
export const minutes = [1, 2, 3] as const;
export const volumeSteps = 20;
export const maxTimedMinutes = Math.floor(
  (Number.MAX_SAFE_INTEGER - 5000) / 60000,
);
export const chimes = [
  "none",
  "bell",
  "gong",
  "bowl",
  "chime",
  "wind",
] as const;
export type Chime = (typeof chimes)[number];

export interface BreathSettings {
  pace: Pace;
  minutes: string | null;
  chime: Chime;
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
  minutes === null ? Infinity : Number(minutes) * 60000 + 5000;
export const canRecord = (elapsedMs: number) => elapsedMs >= 20000;
export const showPhasePrompt = (step: number) => step < 6;

export function soundFile(chime: Chime) {
  return chime === "none"
    ? null
    : `/original/${chime}.${chime === "gong" ? "wav" : "mp3"}`;
}

export function initialSettings(pace?: number): BreathSettings {
  return {
    pace: pace === 3 || pace === 5 ? pace : 4,
    minutes: "3",
    chime: "bell",
    volume: 0.3,
  };
}

const phaseNames = ["inhale", "hold", "exhale", "hold"] as const;
export function phaseAt(ms: number, pace: Pace) {
  const length = phaseSeconds(pace) * 1000;
  const step = Math.floor(ms / length);
  const index = step === 0 ? -1 : (step - 1) % 4;
  return {
    step,
    index,
    name: step === 0 ? "get comfortable" : phaseNames[index],
    progress: (ms % length) / length,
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
