# Adopted and rejected techniques

Each entry records the technique, the measurement before and after, trade-offs and verification limits. Lab measurements come from `scripts/perf/journeys.mjs` unless noted.

## Adopted

### P2, P6, P7 · Demo startup and journal turns (2026-12-11)

The static Pages Router demo shares the journal UI with the authenticated App Router route. Only the private layout supplies Convex controls. The demo build manifest and its referenced chunks contained no Convex client or private session code. Idle and intent imports warm four screen groups. The previous page stays mounted during downloads and draft saves. Later reflection artwork and responses load during the ritual or offline installation.

Five runs per profile on the same Mac, full Chromium 159, production build. Each cell shows median / p90 / max before → after in ms, except bytes. For five samples p90 is the maximum. Turns include 90 samples per profile.

| Metric | Desktop | Throttled mobile |
| --- | --- | --- |
| Cold JS transfer (bytes) | 213518/213518/213518 → 155633/155633/155633 | 213518/213518/213518 → 155633/155633/155633 |
| Cold ready | 422/1490/1490 → 70/119/119 | 2202/2220/2220 → 1594/1600/1600 |
| Turns | 28/51/260 → 32/34/100 | 41/72/152 → 32/42/71 |
| Open entry | 24/33/33 → 32/33/33 | 41/53/53 → 32/33/33 |
| Start mood | 25/31/31 → 32/33/33 | 51/81/81 → 32/34/34 |
| Start breathing | 29/62/62 → 33/33/33 | 54/89/89 → 33/33/33 |

JS fell 27.1% and mobile ready fell 27.6%. Desktop mood p90 missed the supplied baseline by 2 ms. On another desktop run entry and mood both reached 34 ms. Repeating both builds on desktop gave p90s of 34 → 43 ms for turns (max 97 → 99), 33 → 31 for entry, 49 → 32 for mood, and 50 → 47 for breathing. Ready was 75/81/81 → 62/91/91 ms. A trial using direct history updates left a similar delay before the next frame, so native hash navigation stayed in place.

Crossing routers loads a new document. The harness blocks service workers, so it excludes the extra ~23 KB of JS needed for offline ritual content. Four cold mobile taps took 262–759 ms to show the destination while chunks arrived. All 176 sampled frames showed the previous or next page. These are lab results with synthetic entries. Private sessions and physical devices were not measured.

Raw samples on the Mac are in `~/millio-perf/baseline-mac.json` and `~/millio-perf/scratch/p6-p7-p2/` (`after.json`, `desktop-repeat.json`, `base-repeat.json`, `paired-after.json`, `frames/`).

## Rejected

_None yet._
