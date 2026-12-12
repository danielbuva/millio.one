export const tracks = ["rain", "ocean", "forest", "fireplace"] as const;

export function startTrack(track: (typeof tracks)[number]) {
  const context = new AudioContext();
  const controller = new AbortController();
  const { signal } = controller;

  // Start the audio device in the selection gesture. Only the chosen
  // recording is fetched, including on devices with Save-Data enabled.
  const ready = Promise.all([
    context.resume(),
    fetch(`/ambient/${track}.mp3`, { credentials: "omit", signal })
      .then((response) => {
        if (!response.ok) throw new Error("Recording unavailable");
        return response.arrayBuffer();
      })
      .then((bytes) => context.decodeAudioData(bytes)),
  ]).then(([, buffer]) => {
    if (signal.aborted) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const volume = context.createGain();
    volume.gain.value = 0;
    volume.gain.linearRampToValueAtTime(0.38, context.currentTime + 0.6);
    source.connect(volume).connect(context.destination);
    source.start();
  });

  return {
    ready,
    pause: (paused: boolean) => (paused ? context.suspend() : context.resume()),
    close() {
      controller.abort();
      void context.close().catch(() => {});
    },
  };
}
