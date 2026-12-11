# Adopted and rejected techniques

Each entry records the technique, the measurement before and after, trade-offs and verification limits. Lab measurements come from `scripts/perf/journeys.mjs` unless noted.

## Adopted

### P1 · Release detached home videos (2026-12-11)

In an extended mobile run, a heap snapshot at 60 keyboard turns traced 19 detached home pages (38 videos) to Chromium’s pending `Clouds.mp4` loads. Even after two forced collections, node growth rose from +3,112 at 30 turns to +6,562 at 60, then fell to +7 at 120 and 180. The retention was temporary. The standard harness already forces GC before both readings.

On unmount, remove each detached tile’s `src` and call `load()` to cancel loading. Returning may restart a partial download. Mounted playback, motion preferences and the harness are unchanged.

Five production `demo.journey` runs per profile on the same Mac with Chromium 159 and Pixel 7 emulation for mobile. Values are median / p90. With five samples p90 also equals max.

| Growth after 60 turns | Before | After |
| --- | ---: | ---: |
| Throttled mobile nodes | +6,562 / +6,562 | +7 / +7 |
| Throttled mobile listeners | +950 / +966 | +10 / +13 |
| Desktop nodes | +7 / +7 | +7 / +7 |
| Desktop listeners | 0 / 0 | 0 / 0 |

A separate mobile CDP check found zero extra listeners in four runs. In the fifth, all 11 were the harness’s `playing` listeners on one audio element. Desktop turn p90 varied from 51 ms before to 61 ms after and 33 ms on repeat. Mobile turn and sound p90 improved (72 → 65 ms and 1,443 → 516 ms), though maxima rose (152 → 160 ms and 3,580 → 4,588 ms). No physical device or private journal was measured.

## Rejected

_None yet._
