import { useEffect, useRef, useState } from "react";
import { type BreathSettings, phaseAt, totalMs } from "./session";

type Sample = { elapsed: number; paused: boolean; done: boolean };
const first: Sample = { elapsed: 0, paused: false, done: false };

export function useSessionClock(settings: BreathSettings) {
  const [sample, setSample] = useState<Sample>(first);
  const clock = useRef<{
    read: () => number;
    finish: () => void;
    resume: () => void;
  }>({ read: () => 0, finish: () => {}, resume: () => {} });
  const duration = totalMs(settings);
  const { pace } = settings;
  useEffect(() => {
    let bank = 0;
    let anchor: number | null = document.hidden ? null : performance.now();
    let done = false;
    let timer: ReturnType<typeof setTimeout>;
    const read = () =>
      Math.min(
        duration,
        bank + (anchor === null ? 0 : Math.max(0, performance.now() - anchor)),
      );
    function tick() {
      clearTimeout(timer);
      const elapsed = read();
      if (elapsed >= duration) {
        bank = duration;
        anchor = null;
        done = true;
      }
      setSample({ elapsed, paused: !done && anchor === null, done });
      if (anchor !== null && !done) {
        const phase = phaseAt(elapsed, pace);
        timer = setTimeout(
          tick,
          Math.max(
            1,
            Math.min(phase.durationMs - phase.elapsedMs, duration - elapsed),
          ),
        );
      }
    }
    function finish() {
      if (done) return;
      bank = read();
      anchor = null;
      done = true;
      tick();
    }
    function suspend() {
      if (!document.hidden || anchor === null || done) return;
      bank = read();
      anchor = null;
      tick();
    }
    function resume() {
      if (anchor !== null || document.hidden || done) return;
      anchor = performance.now();
      tick();
    }
    clock.current = { read, finish, resume };
    document.addEventListener("visibilitychange", suspend);
    tick();
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", suspend);
    };
  }, [duration, pace]);
  return { ...sample, clock };
}
