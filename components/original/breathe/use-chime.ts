import { useEffect, useRef } from "react";
import { savingData } from "../use-page-turn";
import { type Chime, soundFile } from "./session";

export function useChime(muted: boolean, selected: Chime, volume: number) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const revision = useRef(0);
  function stop() {
    ++revision.current;
    const el = audio.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
  }
  // Warm just the selected recording while the breathing screen is mounted.
  // A preview may have already created it in the selection gesture.
  useEffect(() => {
    const src = soundFile(selected);
    if (muted || !src || volume === 0 || document.hidden || savingData())
      return;
    if (audio.current?.getAttribute("src") !== src) {
      audio.current = new Audio(src);
      audio.current.preload = "auto";
    }
  }, [muted, selected, volume]);

  useEffect(() => {
    if (muted) return;
    return () => {
      ++revision.current;
      audio.current?.pause();
      audio.current?.removeAttribute("src");
      audio.current?.load();
      audio.current = null;
    };
  }, [muted]);

  function play(chime: Chime, volume: number, prime = false) {
    stop();
    const src = soundFile(chime);
    if (muted || !src || volume === 0 || document.hidden) return;
    const old = audio.current;
    const el = old?.getAttribute("src") === src ? old : new Audio(src);
    audio.current = el;
    el.volume = volume;
    el.muted = prime;
    const called = revision.current;
    // Prime the selected element within the start gesture on mobile. Subsequent
    // phase cues reuse it, and a stale preview cannot pause a newer chime.
    el.play()
      .then(() => {
        if (prime && called === revision.current) stop();
      })
      .catch(() => {
        // Platforms with restricted audio still receive the same visual cues.
      });
  }
  return { play, stop };
}
