# Adopted and rejected techniques

Each entry records the technique, the measurement before and after, trade-offs and verification limits. Lab measurements come from `scripts/perf/journeys.mjs` unless noted.

## Adopted

### P2, P6, P7 · Demo startup and journal turns (2026-12-11)

The static Pages Router demo shares the journal UI with the authenticated App Router route. Only the private layout supplies Convex controls. The demo build manifest and its referenced chunks contained no Convex client or private session code. Idle and intent imports warm four screen groups. The previous page stays mounted during downloads and draft saves. Later reflection artwork and responses load during the ritual or offline installation.

Five runs per profile on the same Mac, full Chromium 159, production build. Each cell shows median / p90 / max before → after in ms, except bytes. For five samples p90 is the maximum. Turns include 90 samples per profile.

| Metric | Desktop | Throttled mobile |
| --- | --- | --- |
| Cold JS transfer (bytes) | 213518/213518/213518 → 155649/155649/155649 | 213518/213518/213518 → 155649/155649/155649 |
| Cold ready | 422/1490/1490 → 67/122/122 | 2202/2220/2220 → 1568/1571/1571 |
| Turns | 28/51/260 → 30/45/97 | 41/72/152 → 33/40/59 |
| Open entry | 24/33/33 → 31/47/47 | 41/53/53 → 33/34/34 |
| Start mood | 25/31/31 → 30/50/50 | 51/81/81 → 33/34/34 |
| Start breathing | 29/62/62 → 34/48/48 | 54/89/89 → 32/34/34 |

JS fell 27.1% and mobile ready fell 28.8%. Desktop p90 missed the supplied baseline by 14 ms for entry and 19 ms for mood. Additional five-run desktop measurements of the base and final builds gave ready 75/81/81 → 58/65/65, turns 32/34/97 → 30/46/97, entry 31/33/33 → 30/47/47, mood 33/49/49 → 31/49/49 and breathing 33/50/50 → 33/34/34. Desktop video transfers also varied. Both builds reached a median of 3.16 MB in separate runs.

A trial using direct history updates left a similar delay before the next frame, so native hash navigation stayed in place. Only turns to deferred steps use React transitions. Deferring turns between writing prompts let fast input reach the previous answer.

Crossing routers loads a new document. The harness blocks service workers, so it excludes the extra ~23 KB of JS needed for offline ritual content. Four cold mobile taps took 248–650 ms to show the destination while chunks arrived. All 197 sampled frames showed the previous or next page. These are lab results with synthetic entries. Private sessions and physical devices were not measured.

Raw samples on the Mac are in `~/millio-perf/baseline-mac.json` and `~/millio-perf/scratch/p6-p7-p2/` (`after-final.json`, `base-repeat.json`, `final-desktop-repeat.json`, `frames-final/`).

## Rejected

_None yet._
