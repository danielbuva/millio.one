# Adopted and rejected techniques

Each entry records the technique, the measurement before and after, trade-offs and verification limits. Lab measurements come from `scripts/perf/journeys.mjs` unless noted.

## Adopted

### P4 and P5 · Audio and first paint, 2026-12-11

Mac, Chromium 159, production `/demo`, five fresh contexts per profile on the base and patched builds. Run `--only sounds,theme.light,theme.dim`. Each cell shows median / p90 / max before → after.

| Measurement | Desktop | Throttled mobile |
| --- | --- | --- |
| First turn (ms, 5 starts) | 57 / 175 / 175 → 25 / 47 / 47 | 894 / 1,122 / 1,122 → 23 / 28 / 28 |
| All turns (ms, 90 starts) | 17 / 53 / 175 → 38 / 39 / 47 | 43 / 674 / 1,122 → 42 / 44 / 117 |
| Wrong background per load (0 or 1, each of light and dim) | 1 / 1 / 1 → 0 / 0 / 0 | 1 / 1 / 1 → 0 / 0 / 0 |

A second mobile-only `--only sounds` run measured 41 / 43 / 217 ms across 90 starts and 18 / 217 / 217 ms for first turns. Both all-turn p90s were below 60 ms. First-turn p90 exceeded that target on the repeat. With five contexts, first-turn p90 equals the slowest sample.

**P4** decodes four original clips at idle (128,615 bytes cold) and activates Web Audio in a gesture. Mute and Save-Data skip speculative requests, including worker startup. Early turns and unsupported browsers can use HTMLAudio. The breathing screen warms only its selected chime. Playwright checks cues and volume. Physical iOS playback remains unverified.

The new `sounds` journey waits 1.5 s after the home date renders, then waits for each turn to start to avoid counting cancelled plays or silent chime priming. The harness already observed Web Audio. It now records successful starts after calling `start()`. The desktop median rose 21 ms across all turns. Web Audio includes reported base and output latency, whereas HTMLAudio uses the `playing` event. Neither measures speaker output.

**P5** uses a static head script to read saved appearance before paint. The current CSP allows it. A future script restriction would need to authorize it. The harness blocks hydration and checks the root, wrapper and canvas at first contentful paint. Playwright also releases scripts and checks hydration and theme changes.

## Rejected

_None yet._
