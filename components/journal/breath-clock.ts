export const phases = [
  "Breathe in",
  "Hold gently",
  "Breathe out",
  "Rest",
] as const;
export function breathAt(elapsedMs: number, phaseSeconds: number) {
  const phaseMs = phaseSeconds * 1000;
  const phaseIndex = Math.floor(elapsedMs / phaseMs) % 4;
  const fraction = (elapsedMs % phaseMs) / phaseMs;
  const volume = [fraction, 1, 1 - fraction, 0][phaseIndex] ?? 0;
  return {
    phaseIndex,
    phase: phases[phaseIndex],
    scale: 0.72 + 0.28 * volume,
    seconds: Math.ceil(phaseSeconds * (1 - fraction)),
  };
}
