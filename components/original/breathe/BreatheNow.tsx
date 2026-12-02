import { useEffect, useRef, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import { useJournal } from "@/hooks/journal/context";
import { NavBar, PageWrapper } from "@/components/original/Layout";
import Timer from "@/components/original/icons/Entry/Timer";
import Windmill from "@/components/original/icons/Entry/Windmill";
import { CirclePulse } from "./CirclePulse";
import {
  breathCount,
  type BreathSettings,
  canRecord,
  closingPrompt,
  formatDuration,
  phaseAt,
  phaseSeconds,
} from "./session";
import type { useChime } from "./use-chime";
import { useControls } from "./use-controls";
import { useSessionClock } from "./use-session-clock";

interface Props {
  settings: BreathSettings;
  chime: ReturnType<typeof useChime>;
  setup: () => void;
  journey: (entry?: JournalEntry) => void;
}

export function BreatheNow({ settings, chime, setup, journey }: Props) {
  const session = useSessionClock(settings);
  const { done, paused, elapsed, clock } = session;
  const phase = phaseAt(elapsed, settings.pace);
  const [closingPromptExpired, setClosingPromptExpired] = useState(false);
  const isClosingPrompt = phase.step >= closingPrompt.step;
  const promptVisible =
    paused ||
    !isClosingPrompt ||
    (phase.step === closingPrompt.step &&
      phase.elapsedMs < closingPrompt.visibleMs &&
      !closingPromptExpired);
  const promptText = paused
    ? "session paused"
    : isClosingPrompt
      ? closingPrompt.text
      : phase.name;
  const visible = useControls(done || paused);
  const journal = useJournal();
  const commit = useRef(journal);
  const audio = useRef(chime);
  const lastCue = useRef(0);
  const result = useRef<JournalEntry | null>(null);
  const submission = useRef<{ attempt: number; promise: Promise<void> } | null>(
    null,
  );
  const [outcome, setOutcome] = useState<"saving" | "saved" | "error">(
    "saving",
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    commit.current = journal;
    audio.current = chime;
  }, [journal, chime]);
  useEffect(() => {
    if (done || paused) {
      audio.current.stop();
      return;
    }
    if (phase.step > lastCue.current) {
      lastCue.current = phase.step;
      if (
        settings.chimeTiming === "all" ||
        phase.name === "inhale" ||
        phase.name === "exhale"
      ) {
        audio.current.play(settings.chime, settings.volume);
      }
    }
  }, [
    phase.step,
    phase.name,
    settings.chime,
    settings.chimeTiming,
    settings.volume,
    done,
    paused,
  ]);
  useEffect(() => () => audio.current.stop(), []);
  useEffect(() => {
    if (done || paused || phase.step !== closingPrompt.step) return;
    const remaining = closingPrompt.visibleMs - phase.elapsedMs;
    if (remaining <= 0) return;
    const fade = setTimeout(() => setClosingPromptExpired(true), remaining);
    return () => clearTimeout(fade);
  }, [done, paused, phase.step, phase.elapsedMs]);
  useEffect(() => {
    if (!done) return;
    let mounted = true;
    const durationSeconds = Math.floor(elapsed / 1000);
    const completedAt = Date.now();
    // As in the original, a session appears in the journal on the date
    // practice finished. Retry the same entry, even across midnight.
    const entry: JournalEntry = result.current ?? {
      entryId: crypto.randomUUID(),
      version: 0,
      updatedAt: completedAt,
      occurredAt: completedAt,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      kind: "breathing",
      title: "",
      body: "",
      answers: [],
      durationSeconds,
      paceSeconds: phaseSeconds(settings.pace),
      breathsPerMinute: settings.pace,
    };
    result.current = entry;
    // Duplicate renders and effect reattachment share this submission. Only
    // a deliberate retry after failure starts another attempt.
    if (submission.current?.attempt !== attempt) {
      submission.current = { attempt, promise: commit.current.save(entry) };
    }
    submission.current.promise.then(
      () => {
        if (mounted) setOutcome("saved");
      },
      () => {
        if (mounted) setOutcome("error");
      },
    );
    return () => {
      mounted = false;
    };
  }, [done, elapsed, settings.pace, attempt]);
  useEffect(() => {
    if (!done || outcome === "saved") return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [done, outcome]);

  function finish(right: boolean) {
    if (!visible) return;
    if (done) {
      if (outcome !== "saved" || !result.current) return;
      if (right) journey(result.current);
      else setup();
    } else if (!canRecord(clock.current.read())) {
      if (right) journey();
      else setup();
    } else clock.current.finish();
  }
  const locked = done && outcome !== "saved";
  return (
    <PageWrapper
      immersive
      onPageLeft={() => finish(false)}
      onPageRight={() => finish(true)}
      leftLabel={done ? "back to breathing setup" : "back or finish session"}
      rightLabel={done ? "view journey" : "finish or go to journey"}
      hideLeft={!visible}
      hideRight={!visible}
      disabledLeft={locked}
      disabledRight={locked}
    >
      <div
        className={`original-breath-stage${visible ? "" : " quiet-controls"}`}
      >
        {done ? (
          <div className="breaths-good-job">
            <h1>good job!</h1>
            <div className="stat-cards">
              <div className="stat-card">
                <Windmill boxSize="25" /> {breathCount(elapsed, settings.pace)}
                &nbsp; breaths
              </div>
              <div className="stat-card timer">
                <Timer /> {formatDuration(Math.floor(elapsed / 1000))}
              </div>
            </div>
            {outcome === "error" && (
              <div role="alert" className="breath-save-error">
                <p>your session is still here. reconnect to save it.</p>
                <button
                  type="button"
                  onClick={() => {
                    setOutcome("saving");
                    setAttempt((n) => n + 1);
                  }}
                >
                  try saving again
                </button>
                <button type="button" onClick={setup}>
                  leave without saving
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <CirclePulse
              elapsed={elapsed}
              pace={settings.pace}
              paused={paused}
            />
            <h1
              className={`breath-phase${isClosingPrompt ? " closing-phase" : ""}${promptVisible ? "" : " quiet-phase"}`}
              aria-live="polite"
            >
              {promptText}
            </h1>
          </>
        )}
      </div>
      <NavBar
        middle={
          paused && !done ? (
            <button
              type="button"
              onClick={() => {
                chime.play(settings.chime, settings.volume, true);
                clock.current.resume();
              }}
            >
              resume
            </button>
          ) : (
            <button
              type="button"
              className={`breath-finish${visible && !done ? "" : " faded"}`}
              aria-hidden={done || !visible}
              tabIndex={done || !visible ? -1 : 0}
              disabled={done}
              onClick={() => finish(false)}
            >
              {settings.minutes === null ? "finish session" : "finish earlier"}
            </button>
          )
        }
      />
    </PageWrapper>
  );
}
