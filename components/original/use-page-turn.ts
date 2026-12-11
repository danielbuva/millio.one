import { useEffect, useRef } from "react";

const recordings = [1, 2, 3, 4].map(
  (number) => `/original/PageTurn${number}.mp3`,
);
const volume = 0.3;

export function savingData() {
  return (
    (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData === true
  );
}

export function usePageTurn(muted: boolean) {
  const player = useRef<{ play(): void; stop(): void } | null>(null);

  useEffect(() => {
    if (muted) return;
    const clips = new Map<string, Promise<AudioBuffer | null>>();
    const media = new Map<string, HTMLAudioElement>();
    const controller = new AbortController();
    const { signal } = controller;
    let context: AudioContext | undefined;
    let gain: GainNode | undefined;
    let source: AudioBufferSourceNode | undefined;
    let playing: HTMLAudioElement | undefined;
    let revision = 0;

    // Decode without opening an output device or needing user activation.
    function warm() {
      if (savingData() || !window.AudioContext || !window.OfflineAudioContext)
        return;
      let decoder: OfflineAudioContext;
      try {
        decoder = new OfflineAudioContext(2, 1, 48000);
      } catch {
        return;
      }
      for (const url of recordings) {
        clips.set(
          url,
          fetch(url, { signal, credentials: "omit", cache: "force-cache" })
            .then(async (response) =>
              response.ok
                ? decoder.decodeAudioData(await response.arrayBuffer())
                : null,
            )
            .catch(() => null),
        );
      }
    }

    const frame = requestAnimationFrame(() => {
      if ("requestIdleCallback" in window) {
        const idle = requestIdleCallback(warm);
        signal.addEventListener("abort", () => cancelIdleCallback(idle));
      } else {
        const task = setTimeout(warm, 0);
        signal.addEventListener("abort", () => clearTimeout(task));
      }
    });

    // Start the device in the gesture itself, including touchend on iOS.
    async function unlock() {
      if (!clips.size) return;
      try {
        context ??= new AudioContext();
        if (context.state !== "running") await context.resume();
        if (context.state === "running") return context;
      } catch {
        // Playback can still use the original media element path.
      }
    }
    for (const type of ["pointerdown", "touchend", "keydown"]) {
      window.addEventListener(type, unlock, {
        capture: true,
        once: true,
        signal,
      });
    }

    function stop() {
      revision++;
      source?.stop();
      source = undefined;
      playing?.pause();
      playing = undefined;
    }

    async function play() {
      stop();
      const turn = revision;
      const url = recordings[Math.floor(Math.random() * recordings.length)];
      const clip = clips.get(url);
      if (clip) {
        try {
          const [buffer, output] = await Promise.all([clip, unlock()]);
          if (turn !== revision) return;
          if (buffer && output) {
            if (!gain) {
              gain = output.createGain();
              gain.gain.value = volume;
              gain.connect(output.destination);
            }
            const next = output.createBufferSource();
            next.buffer = buffer;
            next.connect(gain);
            next.start();
            source = next;
            return;
          }
        } catch {
          // A blocked device or failed decode should not block the page turn.
        }
      }
      if (turn !== revision) return;
      const el = media.get(url) ?? new Audio(url);
      media.set(url, el);
      playing = el;
      el.volume = volume;
      el.currentTime = 0;
      void el.play().catch(() => {});
    }

    player.current = { play, stop };
    return () => {
      player.current = null;
      stop();
      cancelAnimationFrame(frame);
      controller.abort();
      void context?.close().catch(() => {});
    };
  }, [muted]);

  return {
    playTurn: () => player.current?.play(),
    stopTurn: () => player.current?.stop(),
  };
}
