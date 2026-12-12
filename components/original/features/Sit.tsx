"use client";

import { useEffect, useRef, useState } from "react";
import type { DraftWriter } from "@/components/journal/draft-writer";
import { SyncNotice } from "@/components/journal/SyncNotice";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { useChime } from "../breathe/use-chime";
import { durationText, entryHash } from "../journey-data";
import { PageWrapper, useMillioPreferences } from "../Layout";
import { JournalNav } from "../JournalHome";
import { AmbientSound } from "./AmbientSound";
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
  registerWriter: (
    writer: Pick<DraftWriter, "needsFlush" | "flush">,
  ) => () => void;
  initialMinutes?: number;
}

export function Sit({ onUp, initialMinutes, registerWriter }: Props) {
  // Keep countdown renders below PageWrapper and its keyboard listener.
  const [phase, setPhase] = useState<Phase>("ready");
  const running = phase === "running";

  return (
    <PageWrapper
      hideLeft
      hideRight
      onPageUp={onUp}
      upLabel="return to mood"
      disabledVertical={running}
      scrollLayout={{
        label: "meditation timer",
        header: (
          <>
            {phase !== "done" && <AmbientSound paused={phase === "paused"} />}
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
        footer: <JournalNav />,
      }}
    >
      <SitTimer
        phase={phase}
        setPhase={setPhase}
        registerWriter={registerWriter}
        initialMinutes={initialMinutes}
      />
    </PageWrapper>
  );
}

function SitTimer({
  phase,
  setPhase,
  registerWriter,
  initialMinutes,
}: {
  phase: Phase;
  setPhase: (phase: Phase) => void;
  registerWriter: Props["registerWriter"];
  initialMinutes?: number;
}) {
  const journal = useJournal();
  const { muted } = useMillioPreferences();
  const chime = useChime(muted, "bowl", 0.5);
  const [minutes, setMinutes] = useState(initialMinutes ?? 5);
  // Resuming moves the deadline forward by just the unspent time.
  const deadline = useRef<number | null>(null);
  const banked = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [outcome, setOutcome] = useState<"saving" | "saved" | "error">(
    "saving",
  );
  const result = useRef<JournalEntry | null>(null);
  const pending = useRef<Promise<boolean> | null>(null);
  const total = minutes * 60_000;
  const finishing = useRef(finish);
  useEffect(() => {
    finishing.current = finish;
  });

  useEffect(() => {
    if (initialMinutes === undefined) setMinutes(readMinutes());
  }, [initialMinutes]);

  useEffect(() => () => finishing.current(true), []);

  // The bottom links and browser history can leave even a running sit.
  // Share a single save across turns and keep a failed result available to retry.
  useEffect(
    () =>
      registerWriter({
        get needsFlush() {
          return (
            deadline.current !== null ||
            banked.current > 0 ||
            pending.current !== null
          );
        },
        async flush() {
          if (!pending.current) finishing.current();
          return pending.current ?? true;
        },
      }),
    [registerWriter],
  );

  useEffect(() => {
    if (phase !== "running") return;
    let lock: WakeLock | null = null;
    let revision = 0;

    function tick() {
      const end = deadline.current;
      if (end === null) return;
      const left = end - Date.now();
      if (left <= 0) finishing.current();
      else setElapsed(Math.max(banked.current, total - left));
    }

    function release() {
      revision++;
      lock?.release().catch(() => {});
      lock = null;
    }

    function visibilityChanged() {
      release();
      tick();
      if (document.hidden || deadline.current === null) return;
      const request = revision;
      navigator.wakeLock
        ?.request("screen")
        .then((sentinel) => {
          if (
            request !== revision ||
            deadline.current === null ||
            document.hidden
          ) {
            return sentinel.release();
          }
          lock = sentinel;
        })
        .catch(() => {});
    }

    visibilityChanged();
    const timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibilityChanged);
      release();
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
      const now = Date.now();
      if (deadline.current === null) return;
      if (now >= deadline.current) return finish();
      banked.current = Math.max(
        banked.current,
        total - (deadline.current - now),
      );
      deadline.current = null;
      setElapsed(banked.current);
      setPhase("paused");
      return;
    }
    // Prime audio within the gesture so the closing bell can sound on phones.
    if (phase === "ready") chime.play("bowl", 0.5, true);
    deadline.current = Date.now() + total - banked.current;
    setPhase("running");
  }

  function save(entry: JournalEntry) {
    setOutcome("saving");
    pending.current = journal.save(entry).then(
      () => {
        pending.current = null;
        setOutcome("saved");
        return true;
      },
      () => {
        setOutcome("error");
        return false;
      },
    );
  }

  function finish(leaving = false) {
    const end = deadline.current;
    if (end === null && banked.current === 0 && leaving) return;
    const now = Date.now();
    const completedAt = end === null ? now : Math.min(now, end);
    const spent =
      end === null
        ? banked.current
        : Math.max(banked.current, total - (end - completedAt));
    // Consume the session before saving so unmount cannot save it twice.
    deadline.current = null;
    banked.current = 0;
    const durationSeconds = Math.floor(spent / 1000);
    if (!leaving) {
      setPhase("done");
      setElapsed(durationSeconds * 1000);
      if (spent >= total && !document.hidden) chime.play("bowl", 0.5);
      if (durationSeconds < 1) setOutcome("saved");
    }
    if (durationSeconds < 1) return;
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
    if (leaving) {
      void journal.save(entry).catch(() => {});
      return;
    }
    result.current = entry;
    save(entry);
  }

  function reset() {
    banked.current = 0;
    pending.current = null;
    result.current = null;
    setElapsed(0);
    setPhase("ready");
  }

  const remaining = total - elapsed;
  const minutesLeft = Math.ceil(remaining / 60_000);
  const timeLeft = `${minutesLeft} minute${minutesLeft === 1 ? "" : "s"} left`;
  const progress = Math.min(1, elapsed / total);
  const running = phase === "running";

  return (
    <div className={`sit sit-${phase}`}>
      {/* Keep notices in the scrolling pane so a storage failure cannot
          cover the timer's retry and discard controls on small screens. */}
      {(outcome !== "error" || journal.conflicts.length > 0) && (
        <div className="original-sync">
          <SyncNotice journal={journal} />
        </div>
      )}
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
      <span
        role="timer"
        aria-live="polite"
        aria-atomic="true"
        className="millio-sr-only"
      >
        {running || phase === "paused" ? timeLeft : ""}
      </span>
      <div className="sit-ring">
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
        <span className="sit-time" aria-hidden="true">
          {phase === "done" ? clock(elapsed) : clock(remaining)}
        </span>
        <button
          type="button"
          className="sit-control"
          onClick={toggle}
          disabled={phase === "done"}
          aria-label={
            phase === "ready"
              ? `begin sitting for ${minutes} minute${minutes === 1 ? "" : "s"}`
              : running
                ? `pause, ${timeLeft}`
                : phase === "paused"
                  ? `resume, ${timeLeft}`
                  : "session complete"
          }
        >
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
      </div>
      <div className="sit-after" role="status">
        {phase === "paused" && (
          <button
            type="button"
            className="original-plain-button"
            onClick={() => finish()}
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
                this session couldn’t be saved. check your connection or
                storage.{" "}
                <button
                  type="button"
                  className="original-plain-button"
                  onClick={() => result.current && save(result.current)}
                >
                  try again
                </button>{" "}
                <button
                  type="button"
                  className="original-plain-button"
                  onClick={reset}
                >
                  discard session
                </button>
              </p>
            )}
            <div className="sit-actions">
              <button
                type="button"
                className="auth-link call"
                disabled={outcome !== "saved"}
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
  );
}
