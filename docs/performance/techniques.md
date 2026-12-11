# Adopted and rejected techniques

Each entry records the technique, the measurement before and after, trade-offs and verification limits. Lab measurements come from `scripts/perf/journeys.mjs` unless noted.

## Adopted

### P3 and P8 · Home videos and gong (in review, 2026-12-11)

Attach muted sources on intersection, pause when hidden and restore the original posters for reduced motion. Copy Clouds without AAC and move its index to the front (2,669,246 → 1,741,549 bytes). All 1,125 frame hashes and desktop/Pixel 7 screenshots at 0 and 2 seconds matched. The 256 kbps MP3 gong cut 2,399,162 → 437,281 bytes. Chromium and WebKit decoded both versions to 13.6 s with a one-sample onset difference. Lossy audio, no listening panel or physical iOS test.

Mac, production Chromium 159, five fresh contexts per profile, `demo.cold` transfer bytes (median / p90, max equals p90). Raw files under `~/millio-perf/scratch/p3-p8/`.

| Profile | Base rerun (before.json) | Changed (after.json) |
| --- | ---: | ---: |
| Desktop | 838,561 / 838,561 | 2,336,096 / 2,467,168 |
| Throttled mobile | 347,341 / 347,341 | 299,035 / 299,035 |

**Missed the 50% desktop target.** Desktop repeat 2,470,404 / 2,470,404 (`repeat.json`). The lead baseline had the same median and a 3,459,701-byte p90. Both videos are immediately visible. Their first three seconds contain 295,230 encoded bytes on top of roughly 295 KB of other resources. The end-index copy (`plain.json`) also missed at 2,205,624 / 2,336,696 and required extra mobile range requests. Resource Timing can omit payloads on interrupted ranges. A separate five-run desktop CDP trace summing MP4 Network.dataReceived dataLength over the same window (network.log) showed video payloads falling 3,164,002 / 3,164,002 → 2,239,541 / 2,243,050 bytes (29% median).

## Rejected

_None yet._
