import type { CSSProperties } from "react";
import { type Pace, phaseAt, phaseSeconds } from "./session";
import "./circle.css";

function Trace({
  inner,
  tracing,
  seconds,
  elapsed,
}: {
  inner?: boolean;
  tracing: boolean;
  seconds: number;
  elapsed: number;
}) {
  const suffix = inner ? "-inner" : "";
  const style: CSSProperties = {
    animationDuration: `${seconds}s`,
    animationDelay: `-${elapsed}ms`,
  };
  return (
    <div className={`trace-container${suffix}`}>
      <div
        className={`half-clipped${suffix} ${tracing ? "trace-clip" : ""}`}
        style={style}
      >
        <div
          className={`half-circle${suffix} clipped${suffix} ${tracing ? "trace-sweep" : ""}`}
          style={{ ...style, animationDuration: `${seconds / 2}s` }}
        />
      </div>
      <div
        className={`half-circle${suffix} fixed${suffix} ${tracing ? "trace-fix" : ""}`}
        style={style}
      />
    </div>
  );
}

export function CirclePulse({
  elapsed,
  pace,
  paused,
}: {
  elapsed: number;
  pace: Pace;
  paused: boolean;
}) {
  const { index, step, progress } = phaseAt(elapsed, pace);
  const sec = phaseSeconds(pace);
  const at = progress * sec * 1000;
  const ready = index === -1;
  // The pulse and both half-circle traces share the phase clock. Restarting
  // a phase uses its actual elapsed offset, including after a hidden-tab pause.
  return (
    <div
      aria-hidden="true"
      className={`circle-container${paused ? " pulse-paused" : ""}`}
      data-phase={index}
    >
      <div className={`circle-pulse-container${ready ? " no-border" : ""}`}>
        <div
          key={`pulse-${step}-${paused}`}
          className={`circle-pulse${ready ? " no-border" : " animate"}`}
          style={{
            animationDuration: `${sec * 4}s`,
            animationDelay: `-${Math.max(0, index * sec * 1000 + at)}ms`,
          }}
        />
      </div>
      <Trace
        key={`inner-${step}-${paused}`}
        inner
        tracing={ready || index === 3}
        seconds={sec}
        elapsed={at}
      />
      <Trace
        key={`outer-${step}-${paused}`}
        tracing={index === 1}
        seconds={sec}
        elapsed={at}
      />
    </div>
  );
}
