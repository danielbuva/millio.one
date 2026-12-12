# Adopted and rejected techniques

Each entry records the technique, the measurement before and after, trade-offs and verification limits. Lab measurements come from `scripts/perf/journeys.mjs` unless noted.

The [full journal follow-up](preview.md) covers the expanded preview, including the archive, offline media, private subscriptions, export and automated budgets. The earlier results below use different builds.

## Adopted

### Vertical pages and the combined journal (2026-12-11)

The three vertical pages ship with the journal. Deferring them made the first turn compete with other idle downloads. The `demo.shelf` journey opens write from the home date, then insights and sit from mood. It measures the first frame after each destination appears, before the slide animation finishes. The measurements below predate that change and follow the original vertical loop. The entry and mood probes also wait for the destination content, since the URL can change while the previous page is still visible.

Five fresh Chromium contexts per profile on the same Mac, production demo, service workers blocked. Values are median / p90 in milliseconds. With five samples p90 equals the slowest run. Reproduce with `node scripts/perf/journeys.mjs --runs 5 --only demo.cold,demo.shelf` against a production server on port 4317.

| Measurement | Desktop deferred → bundled | Throttled mobile deferred → bundled |
| --- | --- | --- |
| Home ready | 82/129 → 74/142 | 1623/1649 → 1664/1758 |
| Journey to write | 49/65 → 48/237 | 922/937 → 74/93 |
| Write to sit | 32/33 → 32/33 | 39/61 → 37/51 |
| Sit to insights | 33/35 → 32/33 | 70/95 → 60/66 |
| Insights to journey | 33/34 → 33/33 | 38/97 → 36/40 |

The mobile first turn saved 848 ms at a cost of 41 ms in median startup. Desktop had one 237 ms first turn. Cold JavaScript transfer through the observation window fell from 168,306 to 163,163 bytes. Against the earlier 213,518-byte pre-shelf baseline that is a 23.6% reduction, short of the 25% target. The mobile ready time improved 24.4% against that baseline. Desktop transfer including visible video remained high at a median of 2,550,418 bytes. These are lab comparisons of the integration builds, before the final adjustment to the timer's storage notice. The individual experiments below used the earlier journal without the vertical pages.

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

### P3 and P8 · Home videos and gong (2026-12-11)

Attach muted sources on intersection, pause when hidden and restore the original posters for reduced motion. Copy Clouds without AAC and move its index to the front (2,669,246 → 1,741,549 bytes). All 1,125 frame hashes and desktop/Pixel 7 screenshots at 0 and 2 seconds matched. The 256 kbps MP3 gong cut 2,399,162 → 437,281 bytes. Chromium and WebKit decoded both versions to 13.6 s with a one-sample onset difference. Lossy audio, no listening panel or physical iOS test.

Mac, production Chromium 159, five fresh contexts per profile, `demo.cold` transfer bytes (median / p90, max equals p90). Raw files under `~/millio-perf/scratch/p3-p8/`.

| Profile | Base rerun (before.json) | Changed (after.json) |
| --- | ---: | ---: |
| Desktop | 838,561 / 838,561 | 2,336,096 / 2,467,168 |
| Throttled mobile | 347,341 / 347,341 | 299,035 / 299,035 |

**Missed the 50% desktop target.** Desktop repeat 2,470,404 / 2,470,404 (`repeat.json`). The lead baseline had the same median and a 3,459,701-byte p90. Both videos are immediately visible. Their first three seconds contain 295,230 encoded bytes on top of roughly 295 KB of other resources. The end-index copy (`plain.json`) also missed at 2,205,624 / 2,336,696 and required extra mobile range requests. Resource Timing can omit payloads on interrupted ranges. A separate five-run desktop CDP trace summing MP4 Network.dataReceived dataLength over the same window (network.log) showed video payloads falling 3,164,002 / 3,164,002 → 2,239,541 / 2,243,050 bytes (29% median).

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

See the [follow-up experiments](preview.md#experiments-and-decisions) for the extra code split, rendering shortcuts and other approaches that did not earn their cost.
