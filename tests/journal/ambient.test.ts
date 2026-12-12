import { afterEach, expect, it, vi } from "vitest";
import { startTrack } from "@/components/original/features/ambient-track";

afterEach(() => {
  vi.unstubAllGlobals();
});

function playback() {
  const source = {
    start: vi.fn(),
    loop: false,
    connect: (node: GainNode) => node,
  };
  const suspend = vi.fn(async () => {});
  const resume = vi.fn(async () => {});
  const close = vi.fn(async () => {});
  class TestAudioContext {
    close = close;
    suspend = suspend;
    resume = resume;
    decodeAudioData = async () => ({});
    createBufferSource = () => source;
    createGain = () => ({
      gain: { linearRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    });
  }
  const fetch = vi.fn(async () => new Response("recording"));
  vi.stubGlobal("AudioContext", TestAudioContext);
  vi.stubGlobal("fetch", fetch);
  return { source, fetch, suspend, resume, close };
}

it("loads the chosen sound anonymously and pauses and resumes a single loop", async () => {
  const audio = playback();
  const track = startTrack("rain");
  await track.ready;
  expect(audio.fetch).toHaveBeenCalledOnce();
  expect(audio.fetch).toHaveBeenCalledWith("/ambient/rain.mp3", {
    credentials: "omit",
    signal: expect.any(AbortSignal),
  });
  expect(audio.source.loop).toBe(true);
  await track.pause(true);
  expect(audio.suspend).toHaveBeenCalledOnce();
  await track.pause(false);
  expect(audio.resume).toHaveBeenCalledTimes(2);
  expect(audio.source.start).toHaveBeenCalledOnce();
  track.close();
  expect(audio.close).toHaveBeenCalledOnce();
});

it("does not start a late recording after the user switches sounds or leaves", async () => {
  const audio = playback();
  const track = startTrack("forest");
  track.close();
  await track.ready;
  expect(audio.source.start).not.toHaveBeenCalled();
  expect(audio.close).toHaveBeenCalledOnce();
});
