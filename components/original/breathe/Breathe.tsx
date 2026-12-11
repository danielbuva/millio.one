"use client";

import { useEffect, useState } from "react";
import type { JournalEntry } from "@/convex/model";
import {
  PageWrapper,
  useMillioPreferences,
} from "@/components/original/Layout";
import { BreatheNow } from "./BreatheNow";
import { initialSettings, validDuration } from "./session";
import { Setup } from "./Setup";
import { useChime } from "./use-chime";
import "./breathe.css";

interface Props {
  onExit: () => void;
  onComplete: (entry: JournalEntry) => void;
  initialPace?: number;
  activeOnMount?: boolean;
}

export function Breathe({
  onExit,
  onComplete,
  initialPace,
  activeOnMount = false,
}: Props) {
  const [settings, setSettings] = useState(() => initialSettings(initialPace));
  const { muted } = useMillioPreferences();
  const chime = useChime(muted, settings.chime, settings.volume);
  const [configured, setConfigured] = useState(false);
  useEffect(() => {
    if (!activeOnMount || configured) return;
    // A pasted, reloaded, or expired session URL has no active practice.
    // Return to setup instead of recording elapsed time without a start gesture.
    const url = new URL(window.location.href);
    url.hash = "breathe";
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, [activeOnMount, configured]);
  if (activeOnMount && configured)
    return (
      <BreatheNow
        settings={settings}
        chime={chime}
        setup={() => {
          setConfigured(false);
          window.location.hash = "breathe";
        }}
        journey={(entry) => {
          if (entry) onComplete(entry);
          else window.location.hash = "journey";
        }}
      />
    );
  return (
    <PageWrapper
      onPageLeft={onExit}
      leftLabel="back"
      rightLabel="begin breathing"
      disabledRight={!validDuration(settings.minutes)}
      onPageRight={() => {
        setConfigured(true);
        chime.play(settings.chime, settings.volume, true);
        window.location.hash = "breathe/now";
      }}
    >
      <Setup
        settings={settings}
        change={setSettings}
        hear={(name) => chime.play(name, settings.volume)}
      />
    </PageWrapper>
  );
}
