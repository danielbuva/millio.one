"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMillioPreferences } from "../Layout";

import { startTrack, tracks } from "./ambient-track";

export function AmbientSound({ paused = false }: { paused?: boolean }) {
  const { muted } = useMillioPreferences();
  const current = useRef<ReturnType<typeof startTrack> | null>(null);
  const [selected, setSelected] = useState("off");
  const [error, setError] = useState(false);

  const stop = useCallback(() => {
    current.current?.close();
    current.current = null;
  }, []);

  const failed = useCallback(() => {
    stop();
    setSelected("off");
    setError(true);
  }, [stop]);

  function choose(value: string) {
    stop();
    setError(false);
    const track = tracks.find((name) => name === value);
    setSelected(track ?? "off");
    if (!track || muted) return;
    try {
      const playing = startTrack(track);
      current.current = playing;
      playing.ready.catch(() => {
        if (current.current === playing) failed();
      });
    } catch {
      failed();
    }
  }

  useEffect(() => {
    if (muted) {
      stop();
      setSelected("off");
    }
    return stop;
  }, [muted, stop]);

  useEffect(() => {
    const playing = current.current;
    if (!playing || selected === "off") return;
    function update() {
      playing?.pause(paused || document.hidden).catch(() => {
        if (current.current === playing) failed();
      });
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [paused, selected, failed]);

  return (
    <div className="ambient-control">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          d="M2 8v2M5.5 5v8M9 2v14M12.5 6v6M16 8v2"
        />
      </svg>
      {muted ? (
        <span title="unmute on your profile">muted</span>
      ) : (
        <select
          aria-label="ambient sound"
          value={selected}
          onChange={(event) => choose(event.currentTarget.value)}
        >
          <option value="off">sound off</option>
          {tracks.map((track) => (
            <option key={track} value={track}>
              {track}
            </option>
          ))}
        </select>
      )}
      {error && <span role="status">sound unavailable</span>}
    </div>
  );
}
