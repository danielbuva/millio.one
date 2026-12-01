import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { Journal } from "@/hooks/journal/provider";
import { Glyph } from "./Illustration";
import { breathAt } from "./breath-clock";
import { formatSession, goTo, newEntry } from "./presentation";

function ring(context: AudioContext) {
  const tone = context.createOscillator();
  const volume = context.createGain();
  tone.frequency.value = 392;
  volume.gain.setValueAtTime(0.001, context.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.04);
  volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.75);
  tone.connect(volume);
  volume.connect(context.destination);
  tone.start();
  tone.stop(context.currentTime + 0.76);
  tone.onended = () => {
    tone.disconnect();
    volume.disconnect();
  };
}
export function Breathing({ journal }: { journal: Journal }) {
  const [phaseSeconds, setPhaseSeconds] = useState(4);
  const [minutes, setMinutes] = useState(1);
  const [chime, setChime] = useState(false);
  const [stage, setStage] = useState<
    "ready" | "active" | "paused" | "finished"
  >("ready");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const base = useRef(0);
  const started = useRef(0);
  const entry = useRef<ReturnType<typeof newEntry> | null>(null);
  const sound = useRef<AudioContext | null>(null);
  const currentPhase = useRef(-1);
  const duration = minutes * 60000;
  const frame = breathAt(elapsed, phaseSeconds);
  const ringStyle: CSSProperties & { "--breath-scale": number } = {
    "--breath-scale":
      stage === "ready" || stage === "finished" ? 0.94 : frame.scale,
  };

  function begin() {
    if (stage === "ready") {
      entry.current = newEntry("breathing");
      base.current = 0;
      currentPhase.current = -1;
    }
    if (chime && typeof AudioContext !== "undefined") {
      try {
        sound.current ??= new AudioContext();
        sound.current
          .resume()
          .catch(() =>
            setError("Sound is unavailable. The visual timer will continue."),
          );
      } catch {
        setError("Sound is unavailable. The visual timer will continue.");
      }
    }
    started.current = performance.now();
    setStage("active");
  }
  useEffect(() => {
    if (stage !== "active") return;
    const read = () =>
      Math.min(duration, base.current + performance.now() - started.current);
    function tick() {
      const ms = read();
      setElapsed(ms);
      if (ms >= duration) {
        base.current = duration;
        setStage("finished");
        return;
      }
      const next = Math.floor(ms / (phaseSeconds * 1000));
      if (next !== currentPhase.current) {
        currentPhase.current = next;
        if (chime && sound.current?.state === "running") ring(sound.current);
      }
    }
    function pauseHidden() {
      if (document.hidden) {
        base.current = read();
        setElapsed(base.current);
        setStage("paused");
      }
    }
    tick();
    const timer = window.setInterval(tick, 100);
    document.addEventListener("visibilitychange", pauseHidden);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", pauseHidden);
    };
  }, [stage, duration, chime, phaseSeconds]);
  useEffect(
    () => () => {
      sound.current?.close().catch(() => {});
    },
    [],
  );
  function pause() {
    base.current = Math.min(
      duration,
      base.current + performance.now() - started.current,
    );
    setElapsed(base.current);
    setStage("paused");
  }
  function finish() {
    if (stage === "active") pause();
    setStage("finished");
  }
  async function save() {
    if (!entry.current || saving) return;
    setSaving(true);
    try {
      await journal.save({
        ...entry.current,
        title: "A breathing pause",
        durationSeconds: Math.max(1, Math.floor(elapsed / 1000)),
        paceSeconds: phaseSeconds,
      });
      goTo("history");
    } catch {
      setError("This session is still open. Try saving it again.");
      setSaving(false);
    }
  }
  return (
    <div className="j-breathe">
      <header className="j-heading">
        <p className="j-kicker">Box breathing</p>
        <h1 tabIndex={-1}>Breathing.</h1>
      </header>
      <div className="j-breathe-spread">
        <div className="j-breathe-visual">
          <div className="j-breath-rings" style={ringStyle} aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="j-breath-cue">
            <span role="status">
              {stage === "ready"
                ? "Settle in."
                : stage === "finished"
                  ? "Well done."
                  : stage === "paused"
                    ? "Paused."
                    : frame.phase}
            </span>
            <small>
              {stage === "ready"
                ? "Follow the circle"
                : stage === "finished"
                  ? `${formatSession(elapsed / 1000)} practiced`
                  : stage === "paused"
                    ? "Resume when ready"
                    : `${frame.seconds} sec`}
            </small>
          </div>
        </div>
        <div className="j-breathe-options">
          {stage === "ready" ? (
            <>
              <h2>A moment to breathe.</h2>
              <p>
                Breathe in, hold, breathe out, and rest. Follow a pace that
                feels comfortable.
              </p>
              <button type="button" className="j-primary" onClick={begin}>
                Start breathing <Glyph name="arrow" size={16} />
              </button>
              <label className="j-field">
                <span>Session length</span>
                <select
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                >
                  {[1, 2, 3].map((m) => (
                    <option key={m} value={m}>
                      {m} {m === 1 ? "minute" : "minutes"}
                    </option>
                  ))}
                </select>
              </label>
              <label className="j-field">
                <span>Time per phase</span>
                <select
                  value={phaseSeconds}
                  onChange={(e) => setPhaseSeconds(Number(e.target.value))}
                >
                  {[3, 4, 5].map((s) => (
                    <option key={s} value={s}>
                      {s} seconds
                    </option>
                  ))}
                </select>
              </label>
              <label className="j-check">
                <input
                  type="checkbox"
                  checked={chime}
                  onChange={(e) => setChime(e.target.checked)}
                />
                Play a soft chime at each phase
              </label>
            </>
          ) : stage === "finished" ? (
            <>
              <h2>Take your time.</h2>
              <p>
                You practiced for {Math.floor(elapsed / 1000)} seconds. Keep a
                record of this pause in your journal.
              </p>
              <button
                type="button"
                className="j-primary"
                disabled={saving || elapsed < 1000}
                onClick={save}
              >
                Save session
              </button>
              <a className="j-back" href="#today">
                Return to today
              </a>
            </>
          ) : (
            <>
              <p className="j-kicker">
                {stage === "paused" ? "Session paused" : "Session in progress"}
              </p>
              <h2>
                {formatSession(Math.ceil((duration - elapsed) / 1000))}{" "}
                remaining
              </h2>
              <button
                type="button"
                className="j-primary"
                onClick={stage === "active" ? pause : begin}
              >
                {stage === "active" ? "Pause" : "Resume"}
              </button>
              <button type="button" className="j-text-button" onClick={finish}>
                Finish early
              </button>
            </>
          )}
          {error && (
            <p role="alert" className="j-error">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
