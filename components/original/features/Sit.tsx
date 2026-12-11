"use client";

import { useEffect, useRef, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { useChime } from "../breathe/use-chime";
import { durationText, entryHash } from "../journey-data";
import { PageWrapper, useMillioPreferences } from "../Layout";
import { FeatureNav } from "./FeatureNav";
import "./features.css";

export const sitMinutes = [1, 3, 5, 10, 15, 20] as const;
const storageKey = "millio-sit-minutes";
const radius = 46;
const circumference = 2 * Math.PI * radius;

type Phase = "ready" | "running" | "paused" | "done";

function readMinutes() {
  try {
    const value = Number(localStorage.getItem(storageKey));
    return (sitMinutes as readonly number[]).includes(value) ? value : 5;
  } catch {
    return 5;
  }
}

export function clock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

type WakeLock = { release(): Promise<void> };

interface Props {
  onUp: () => void;
  onDown: () => void;
  initialMinutes?: number;
}

export function Sit({ onUp, onDown, initialMinutes }: Props) {
  const journal = useJournal();
  const { muted } = useMillioPreferences();
  const chime = useChime(muted);
  const [minutes, setMinutes] = useState(initialMinutes ?? 5);
  const [phase, setPhase] = useState<Phase>("ready");
  // Elapsed time is measured from the wall clock so a throttled background
  // tab still finishes on time.
  const startedAt = useRef(0);
  const banked = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [outcome, setOutcome] = useState<"saving" | "saved" | "error">(
    "saving",
  );
  const result = useRef<JournalEntry | null>(null);
  const total = minutes * 60_000;
  const finishing = useRef((_spent: number) => {});
  useEffect(() => {
    finishing.current = finish;
  });

  useEffect(() => {
    if (initialMinutes === undefined) setMinutes(readMinutes());
  }, [initialMinutes]);

  useEffect(() => {
    if (phase !== "running") return;
    function tick() {
      const now = banked.current + Date.now() - startedAt.current;
      setElapsed(Math.min(now, total));
      if (now >= total) finishing.current(total);
    }
    const timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    let lock: WakeLock | null = null;
    const wake = (
      navigator as Navigator & {
        wakeLock?: { request(type: "screen"): Promise<WakeLock> };
      }
    ).wakeLock;
    wake
      ?.request("screen")
      .then((l) => {
        lock = l;
      })
      .catch(() => {});
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      lock?.release().catch(() => {});
    };
  }, [phase, total]);

  function choose(value: number) {
    setMinutes(value);
    try {
      localStorage.setItem(storageKey, String(value));
    } catch {
      /* Still usable in this tab. */
    }
  }

  function toggle() {
    if (phase === "done") return;
    if (phase === "running") {
      banked.current += Date.now() - startedAt.current;
      setPhase("paused");
      return;
    }
    // Prime audio within the gesture so the closing bell can sound on phones.
    if (phase === "ready") chime.play("bowl", 0.5, true);
    startedAt.current = Date.now();
    setPhase("running");
  }

  function save(entry: JournalEntry) {
    setOutcome("saving");
    journal.save(entry).then(
      () => setOutcome("saved"),
      () => setOutcome("error"),
    );
  }

  function finish(spent: number) {
    setPhase("done");
    setElapsed(spent);
    if (spent >= total) chime.play("bowl", 0.5);
    const durationSeconds = Math.floor(spent / 1000);
    if (durationSeconds < 1) {
      setOutcome("saved");
      return;
    }
    const completedAt = Date.now();
    const entry: JournalEntry = {
      entryId: crypto.randomUUID(),
      version: 0,
      updatedAt: completedAt,
      occurredAt: completedAt,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      kind: "meditation",
      title: "",
      body: "",
      answers: [],
      durationSeconds,
    };
    result.current = entry;
    save(entry);
  }

  function reset() {
    banked.current = 0;
    result.current = null;
    setElapsed(0);
    setPhase("ready");
  }

  const remaining = total - elapsed;
  const progress = Math.min(1, elapsed / total);
  const running = phase === "running";

  return (
    <PageWrapper
      hideLeft
      hideRight
      onPageUp={onUp}
      onPageDown={onDown}
      disabledVertical={running}
      scrollLayout={{
        label: "meditation timer",
        header: (
          <>
            <h1>sit.</h1>
            <p className="home-date">
              {phase === "done"
                ? "good job!"
                : running
                  ? "just breathe."
                  : "a quiet timer. nothing else."}
            </p>
            <div className="divider" />
          </>
        ),
        footer: <FeatureNav page="sit" />,
      }}
    >
      <div className={`sit sit-${phase}`}>
        {phase === "ready" && (
          <fieldset className="sit-minutes">
            <legend className="reflections">MINUTES</legend>
            {sitMinutes.map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={minutes === value}
                className={minutes === value ? "sit-chosen" : undefined}
                onClick={() => choose(value)}
              >
                {value}
              </button>
            ))}
          </fieldset>
        )}
        <button
          type="button"
          className="sit-ring"
          onClick={toggle}
          disabled={phase === "done"}
          aria-label={
            phase === "ready"
              ? `begin sitting for ${minutes} minute${minutes === 1 ? "" : "s"}`
              : running
                ? "pause"
                : phase === "paused"
                  ? "resume"
                  : "session complete"
          }
        >
          <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
            <circle className="sit-track" cx="50" cy="50" r={radius} />
            <circle
              className="sit-progress"
              cx="50"
              cy="50"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={circumference * progress}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <span className="sit-time" aria-hidden={running}>
            {phase === "done" ? clock(elapsed) : clock(remaining)}
          </span>
          <span className="sit-cue">
            {phase === "ready"
              ? "begin"
              : running
                ? ""
                : phase === "paused"
                  ? "resume"
                  : ""}
          </span>
        </button>
        <div className="sit-after" role="status">
          {phase === "paused" && (
            <button
              type="button"
              className="original-plain-button"
              onClick={() => finish(elapsed)}
            >
              end session
            </button>
          )}
          {phase === "done" && (
            <>
              <p>
                {elapsed >= 1000
                  ? `you sat for ${durationText(Math.floor(elapsed / 1000))}.`
                  : "nothing to keep this time."}
              </p>
              {outcome === "saving" && <p>keeping it in your journey…</p>}
              {outcome === "error" && result.current && (
                <p>
                  this session couldn’t be saved.{" "}
                  <button
                    type="button"
                    className="original-plain-button"
                    onClick={() => result.current && save(result.current)}
                  >
                    try again
                  </button>
                </p>
              )}
              <div className="sit-actions">
                <button
                  type="button"
                  className="auth-link call"
                  onClick={reset}
                >
                  sit again
                </button>
                {outcome === "saved" && result.current && (
                  <a
                    className="auth-link call"
                    href={`#${entryHash(result.current.entryId)}`}
                  >
                    see entry
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
