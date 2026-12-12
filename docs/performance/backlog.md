# Performance backlog

Living list for the end-to-end performance initiative. Status: `open`, `assigned`, `in review`, `adopted`, `rejected`, `blocked`. Every adopted change needs a before/after run of `scripts/perf/journeys.mjs` (or a narrower reproducible measurement) recorded in [techniques.md](techniques.md).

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

P1–P8 are integrated with the vertical journal. Two targets remain open. The combined demo reduced JavaScript transfer by 23.6% against a 25% target, and the visible videos still exceed the desktop transfer budget. See the [combined measurements](techniques.md) for timings and trade-offs.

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
| P9 | Hash navigation renders one task later than the input (hashchange hop) | turn p90 115 ms mobile | Input-to-feedback latency | Medium | open |
| P10 | Private journal shows "Opening your journal…" until WebSocket auth + `users.me` round trips complete | code path `PrivateSession` | Startup latency for real users | Medium-high | open (needs local backend to measure) |
| P11 | Journal context value and preferences context recreated each render, re-rendering every consumer | code | CPU per interaction | Low | open |
| P12 | Demo draft saves serialize the entire demo state to sessionStorage on each debounced keystroke | code | Typing latency | Low | open |
| P13 | Performance budgets and an automated regression check in CI | none exist | Prevent regressions | Low | open |
