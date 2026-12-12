# Performance backlog

Record adopted work with a before/after run of `scripts/perf/journeys.mjs` or a narrower reproducible measurement. See [earlier techniques](techniques.md) and the [expanded preview measurements](preview.md).

## Baseline (2026-12-11, `83602fc`)

Lab only: Chrome for Testing 158 on a Linux cloud host, production `next build` + `next start`, demo data, five fresh contexts per row. "mobile" = Pixel 7 emulation, 4x CPU slowdown, 150 ms latency, 1.6 Mbps down. Not physical-device or field data. Raw samples: [baseline-2026-12-11.json](baseline-2026-12-11.json).

| Metric (median, p90 where it differs) | Desktop | Mobile (throttled) |
| --- | ---: | ---: |
| Landing FCP / LCP | 52 / 52 ms | 556 / 580 ms |
| Landing total blocking time | 0 ms | 99 ms (longest task 149 ms) |
| Demo FCP | 76 ms | 752 ms |
| Demo hydrated (date rendered) | 167 ms | **2,340 ms** |
| Demo bytes in first 3 s after load | 1.17 MB (p90 2.63 MB) | 0.35 MB |
| Demo first-party JS (decoded / transferred) | 676 KB / 214 KB | same |
| Page turn, input to next paint | 31 ms (p90 36) | 53 ms (p90 115, max 144) |
| First page-turn sound, input to playing | 21 ms (p90 39) | 62 ms (p90 **1,156**, max 5,438) |
| Landing arrow to sign-in painted | 37 ms | 561 ms |
| DOM nodes / listeners after 60 turns | +7 / +0 | **+6,562 / +966** |

## Opportunities

P1–P8 describe the earlier, smaller journal. Keep the original cold video and JavaScript goals open. The current build budget covers initial HTML references and excludes delayed imports. Compare whole-journey bytes separately.

| # | Opportunity | Evidence | Impact | Risk | Status |
| --- | --- | --- | --- | --- | --- |
| P1 | Mobile node/listener growth during page turns | +6,562 nodes, +966 listeners after 60 turns (mobile only) | Memory, long sessions | Low | adopted |
| P2 | Hydration gap on throttled mobile demo (FCP 752 → interactive 2,340 ms) | demo.cold `ready` | Startup latency | Medium | adopted |
| P3 | Both home tile videos preload in full on load; Clouds.mp4 carries an unused 192 kbps audio track | 0.9–2.6 MB in the first 3 s on desktop | Bandwidth, battery | Low | adopted |
| P4 | Page-turn and chime audio created lazily on first input | first sound p90 1.2 s on mobile | Perceived feedback latency | Low | adopted |
| P5 | Light/dim theme flashes black on every full load (preference read after hydration) | code: `Layout` reads `localStorage` in an effect | Flicker | Low | adopted |
| P6 | Demo route ships the Convex client and private session code | `/demo` chunk list includes convex 1.51 client | JS bytes, parse time | Low | adopted |
| P7 | Code-split rarely first-used screens (breathing, reflections, entry reader, preferences) with idle/intent prefetch | 129 KB journal chunk loaded on boot | Startup JS | Medium | adopted |
| P8 | `gong.wav` is 2.4 MB PCM; every other recording is compressed | ffprobe | Bandwidth, offline cache size | Low (transparent transcode) | adopted |
| P9 | Keep native hash history, limit render work and cancel obsolete transitions | Interrupted turns, Back and writing tests | Input latency | Medium | adopted |
| P10 | Keep server validation before private display | Returning-user timing varies across local browsers | Account isolation | High | blocked on hosted measurements |
| P11 | Stabilize the keyboard listener, reuse rows and narrow clock updates | No listener churn during typing or label work on narrowing searches | CPU, idle wakeups | Low | adopted |
| P12 | Separate draft autosaves from history | 487,379 → 3,632 characters per save in the archive journey | Typing, storage | Low | adopted |
| P13 | Guard initial JS and CSS, request counts and rendering work | Build ceilings and behavioral tests | Regressions | Low | adopted |
| P14 | Load private collections on demand and skip unchanged device writes | Two unrelated subscriptions removed from home, six cache writes reduced to one in the unchanged-page case | Network, device I/O | Medium | adopted |
| P15 | Reuse public recordings across visits and move the evening video index | Two fewer startup seeks, identical frames | Network, playback | Medium | adopted |
| P16 | Split archive and retrospective code further | More requests, later mobile first paint, missed CSS budget | Cold start | Medium | rejected |
| P17 | Investigate long-tail turns and video buffering on physical phones | Synthetic timings vary, especially under concurrent load | Latency, energy | Medium | open |
| P18 | Compare cold media payload and full idle JS with a production CDN | Public warm-cache win leaves both visible films on a first visit | Delivery cost | Medium | blocked on authorized environment |
| P19 | Profile hosted query reads, export contention and cache writes per active journal | Local tests count work without measuring backend bills | Operating cost | Medium | blocked on authorized environment |
