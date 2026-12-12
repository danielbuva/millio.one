# Expanded journal performance report

Measured locally on December 11, 2026, Pacific time. The baseline is `7e999f1`, with the new screens already present. The [measurement summaries](preview-2026-12-11.json) separate the first integration at `18048c9`, the public HTTP caching trial, the rejected code split and the final repeat at `585faae`. [Earlier measurements](techniques.md) cover a smaller product.

## What changed for a writer

A draft now saves without copying the journal. In a browser with 480 entries and a 3,400-character draft, the autosave wrote **3,632 characters instead of 487,379**. The first save of a legacy tab and a completed entry still write the full snapshot. A revision ties the pending draft to that snapshot. Interrupted cleanup cannot revive an old draft, and the tab can report storage failure and keep writing in memory. A full save can temporarily need room for both records.

A reader opening Journey can return from Calendar, Search, Year, Memories, Letters and Bookmarks with less scripting. The archive benchmark records the first animation frame after the transition is ready and the end of the slide separately. Those are browser timings. They do not measure when photons reach a physical display. This distinction follows the [interaction latency breakdown](https://web.dev/articles/optimize-inp).

### Archive with 120 loaded entries

The first comparison used three fresh contexts per browser profile. Each made 15 turns, including entering and leaving Write and opening Journey. Timings below are median / p90 / maximum in milliseconds across 45 turns. The script and layout rows cover all six archive round trips in each run and show median / maximum across three runs.

| Measure | Before | First integration |
| --- | ---: | ---: |
| Constrained first frame | 147 / 199 / 245 | 114 / 142 / 161 |
| Constrained completed slide | 482 / 534 / 581 | 448 / 481 / 497 |
| Constrained gap between animation frames | 17 / 17 / 133 | 17 / 17 / 17 |
| Constrained script time | 820 / 844 | 228 / 241 |
| Constrained layout time | 337 / 338 | 331 / 337 |
| Desktop first frame | 65 / 82 / 260 | 63 / 82 / 368 |
| Desktop completed slide | 399 / 416 / 597 | 396 / 415 / 697 |
| Desktop script time | 181 / 192 | 88 / 94 |
| Desktop layout time | 70 / 75 | 101 / 106 |

Median long tasks in the constrained archive dropped from 15 to 8. Desktop layout cost rose in the first comparison, and the longest desktop turn was slower. The script time saved exceeded the extra layout time. The repeat below checks how much of that difference held.

### Short visits and extended use

In the first comparison the constrained median / p90 time to the destination frame fell from 184 / 197 to 123 / 148 ms for Write, 129 / 148 to 84 / 109 ms for Insights and 84 / 94 to 68 / 84 ms for Sit. Vertical transitions remain silent. The public sign-in route is warmed only during the arrow reveal on a visible demo-only landing page with data saving off. The benchmark waits 1.2 s after the arrow appears, so early clicks can still pay the fetch cost.

Results varied. Constrained sign-in was 621 / 706 → 86 / 425 ms, while desktop went from 76 / 78 to 107 / 129 ms. Constrained landing first paint went from 516 to 536 ms and median blocking time from 29 to 42 ms. In both builds the light and dim theme probes recorded zero incorrect frames at the sampled point. The first constrained sound start went from 23 / 56 to 33 / 76 ms. The Web Audio median across starts held at 42 ms. Playback events and estimated output latency cannot verify sound at the speaker.

The constrained turn median held at about 67 ms but p90 / maximum rose from 100 / 117 to 112 / 374 ms. The worst mood start rose from 108 to 327 ms and worst keystroke from 32 to 120 ms. Typing p90 remained at the 16 ms measurement floor. After another 60 rapid turns and forced garbage collection, median heap growth fell from 578 to 563 KiB on desktop and 593 to 569 KiB under emulation. Neither profile showed retained listener growth.

### Final repeat

Each cell shows baseline → final. For metrics with three observations the pair is median / maximum. For turns and individual keys the triple is median / p90 / maximum. All times are milliseconds.

| Measurement | Desktop | Constrained |
| --- | ---: | ---: |
| Cold demo ready | 87 / 106 → 186 / 204 | 1,684 / 1,720 → 1,676 / 1,685 |
| Cold first paint | 52 / 56 → 80 / 112 | 640 / 644 → 624 / 632 |
| Cold transferred bytes | 2,622,547 / 2,622,547 → 2,624,042 / 2,624,042 | 389,478 / 389,478 → 387,137 / 387,137 |
| Cold JS bytes including idle work | 171,271 / 171,271 → 172,743 / 172,743 | 171,271 / 171,271 → 172,743 / 172,743 |
| Warm demo ready | 32 / 40 → 34 / 35 | 1,053 / 1,185 → 390 / 524 |
| Warm transferred bytes | 2,238,105 / 2,238,105 → 1,200 / 1,200 | 5,036 / 5,036 → 1,200 / 1,200 |
| Landing arrow to sign-in | 76 / 78 → 62 / 63 | 621 / 706 → 87 / 93 |
| Overview turns | 45 / 79 / 115 → 45 / 78 / 354 | 67 / 100 / 117 → 66 / 102 / 192 |
| Start mood | 33 / 34 → 33 / 33 | 53 / 108 → 37 / 50 |
| Open entry | 30 / 31 → 31 / 32 | 42 / 73 → 29 / 35 |
| Start breathing | 33 / 33 → 32 / 33 | 59 / 63 → 34 / 35 |
| Keystrokes | 16 / 16 / 16 → 16 / 16 / 16 | 16 / 16 / 32 → 16 / 16 / 24 |
| Archive first frame | 65 / 82 / 260 → 65 / 76 / 82 | 147 / 199 / 245 → 114 / 137 / 162 |
| Archive completed slide | 399 / 416 / 597 → 398 / 400 / 417 | 482 / 534 / 581 → 448 / 468 / 497 |
| Archive inter-frame gap | 17 / 17 / 17 → 17 / 17 / 17 | 17 / 17 / 133 → 17 / 17 / 17 |
| Archive script time | 181 / 192 → 58 / 60 | 820 / 844 → 213 / 237 |
| Archive layout time | 70 / 75 → 74 / 75 | 337 / 338 → 311 / 333 |
| Archive long tasks | 0 / 1 → 0 / 0 | 15 / 16 → 8 / 10 |

The last run reduced median script time across the constrained archive by **74%**, brought the mobile p90 completed slide down to **468 ms** and eliminated the earlier large desktop layout increase. Desktop median layout was still 4 ms higher. Overview turns had worse maxima in both profiles despite similar median and p90 values. We kept those outliers in the comparison.

The warm visit reused public recordings before the service worker took control. Desktop transfer fell from 2,238,105 to 1,200 bytes. Both videos remain visible on a cold desktop visit. HTTP cache lifetime is one hour, while the service worker can retain equivalent old files until its cache is replaced. The first desktop load still transferred about 2.62 MB, including 1,472 extra bytes of JavaScript compared with the baseline.

The 186 ms median desktop cold start above overlapped other tests. In a separate comparison with the other suites stopped, five alternating cold loads per build yielded median / maximum ready times of **156 / 342 ms before and 74 / 170 ms after**. First paint medians were 76 and 68 ms. The order was fixed, baseline first, and variation was large. There is no repeatable desktop startup regression or precise speedup estimate from these samples.

## Private journals and operational cost

- The app still validates the session and account before showing private text. The signed-in home subscribes to neither letters nor bookmarks. A single reader can query one indexed bookmark. The full collection still loads its IDs when requested. Mood receives the lifetime aggregate and Insights requests the series. The loopback test counts only subscription names. It checks that the listener sees the history query before counting zero unrelated queries.
- An unchanged recent page triggers one device cache update across six history page loads, down from six. Trusted storage remains optional and owner-scoped. A memory-only user can see already loaded mood rows offline. Pending edits, conflict resolution, cache clearing and account switching have separate tests.
- The first export page establishes the owner and revision. Up to three paginated streams then run in parallel in batches of 50. A change to entries, bookmarks or letters invalidates the export. A failed stream stops further pagination and the writer can retry. This costs an indexed revision lookup and up to one extra revision row per owner, updated transactionally for keepsake changes and removed on purge. It does not introduce a subscription or a background export.
- The pending letter lock survives page navigation. Overdue letter recovery runs against the next opening while looking at letters. Server scheduling remains authoritative. There is no early success message for an uncommitted write.

Seven returning-user reloads in each local browser measured navigation start to the first frame with the home date. Desktop Chromium median / maximum was **54 / 56 → 62 / 84 ms** and iPhone-sized WebKit was **141 / 230 → 89 / 116 ms**. The different directions and local transport do not establish a hosted latency improvement. The subscription and storage counts are the repeatable savings. The portable export, recovery and account deletion tests use a synthetic mailbox on a separate SQLite-backed local Convex instance.

## Experiments and decisions

| Area | Decision and evidence |
| --- | --- |
| Archive and calendar | Reuse cards and bounded date formatters, group days once and reuse search text while a search is mounted. Formatting caches hold up to four zones per format. [MDN explains repeated formatter lookup costs](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/toLocaleDateString). Subtract a calendar day in the entry’s zone for yesterday. |
| Insights and annual summaries | Reuse date keys, totals and chart labels. Preserve the accessible point list. The 100-point rendering probe reduced repeated formatter work from about 230 calls to a single formatter. Avoid retaining personal journal text in a shared search index. |
| Input, motion and scheduling | Keep one keyboard handler through edits, coalesce eye tracking to animation frames, use passive scrolling, retire interrupted transitions and scope movement properties to the transition. Schedule clock updates at visible boundaries and suspend them while hidden. Preserve native history, browser Back, unsaved work and reduced motion. |
| Public delivery | Cache only two public videos and four ambient tracks for one hour over HTTP. The offline worker has a separate lifetime. Reuse complete responses, skip the legacy script, and synthesize consistent partial responses on both network and cache hits. A cold nonzero range cannot populate the full-file cache. [HTTP range semantics](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Range_requests) guided the 206 and 416 checks. No personalized HTML or journal data enters Cache Storage. |
| Film startup | Both visible posters and motion preferences remain intact, following [video loading guidance](https://web.dev/articles/lazy-loading-video). Moving the evening MP4 index from the end to the front removed two seeks in a local Chromium playback trace. `qt-faststart` kept the file at 494,756 bytes. The complete FFmpeg frame checksum list matched for all 300 frames. |
| Rejected extra code split | Moving archive features behind another import saved about 4 KB of initial compressed JS but added six observed requests and pushed initial CSS to 9,887 bytes. Constrained median first paint rose from 640 to 792 ms and ready time from 1,684 to 1,793 ms. Reverted. |
| Other approaches left out | Variable-height writing and preserved scroll positions make [off-screen rendering containment](https://web.dev/articles/content-visibility) hard to size accurately. Kept incremental loading. No lossy film re-encode, speculative private requests, auth bypass, new runtime dependency or background worker for short computations. |

The local Node probes isolate data work. With 960 synthetic entries and 15 timed iterations after warm-up, median / p90 in ms was 6.105 / 6.411 → 1.803 / 1.973 for Journey, 33.160 / 35.395 → 0.750 / 0.808 for seven calendar selections and 11.195 / 12.188 → 2.325 / 2.537 for six search prefixes. For 10,000 unchanged rows median Insights / Year / Memories went from 10.217 / 21.602 / 17.485 to 1.830 / 6.436 / 0.564 ms. One 960-row Year repeat had worse p90, 5.584 → 12.923 ms. The simulated store with 500 entries and a 16,000-character draft wrote 1,072,650 → 16,228 characters and took 14.742 / 24.685 → 0.769 / 1.136 ms to validate and restore. These numbers exclude actual browser I/O, layout and painting.

## Reproduce and guard

The final local run passed both TypeScript projects, lint, 126 unit and integration tests with the optional probes enabled, the production build and both asset budgets. The public browser run passed 124 checks, skipping 12 separate signed-in cases and two Chromium-only offline checks on WebKit. The dedicated private run passed seven and skipped five desktop-only checks on WebKit. An additional Chromium run passed the expanded byte-range and validator assertions. The independent review cleared the fixes for navigation during a pending letter save, export consistency, memory-only offline mood history, pagination and daylight saving boundaries.

The local run used Node 26.11.0, pnpm 10.34.5 and Playwright 1.65.1. CI targets Node 24. Use a clean checkout with Chromium and WebKit installed. Build the public app without private account configuration. Run one server per build. To measure the baseline, use the same updated harness against a server built from `7e999f1`. Run timing and traces separately.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm exec tsc -p convex/tsconfig.json --noEmit
pnpm lint
TZ=America/Los_Angeles MILLIO_HISTORY_BENCH=1 MILLIO_DEMO_BENCH=1 pnpm test --reporter=verbose --silent=false
pnpm build
node scripts/perf/budget.mjs
pnpm test:e2e
pnpm exec next start --hostname 127.0.0.1 --port 4319
```

From a second terminal, with the server already running, collect timings and optional synthetic traces.

```sh
node scripts/perf/journeys.mjs --base http://127.0.0.1:4319 --runs 3 --out /tmp/millio.json
node scripts/perf/journeys.mjs --base http://127.0.0.1:4319 --runs 1 --only demo.archive --trace /tmp/millio
```

For signed-in measurements, use [the isolated local backend](../operations.md) in a disposable checkout. Confirm the local mailbox and loopback URLs before the private build. Let Playwright start its own server on 4317. Run the timing case separately to avoid exhausting the local sign-in quota.

```sh
pnpm build
MILLIO_PRIVATE_E2E=1 pnpm exec playwright test tests/e2e/private.spec.ts tests/e2e/onboarding.spec.ts --workers=2
MILLIO_PRIVATE_E2E=1 MILLIO_PRIVATE_PERF=1 pnpm exec playwright test tests/e2e/private.spec.ts --grep 'timing a returning' --workers=1
```

CI checks the demo HTML’s initial scripts and styles, counting each modern URL once and compressing each file at gzip level 6. Initial JS grew from 152,045 to **153,455 bytes** against a 156,000 ceiling. CSS grew from 8,864 to **8,892 bytes** against 9,500. These limits allow modest build variation. Browser tests also enforce a single fetch on a complete media fill, no legacy polyfill in the offline cache, no extra time formatting on narrowing search results and stable listener counts during typing. Unit tests bound draft size and chart formatting and check cache invalidation. Real-time timings remain diagnostic because machine load varies.

### Limits

Chromium 159.0.8154.6 ran on one Mac with a 1440 × 1000 viewport or Pixel 7 emulation, 4× CPU slowdown, 150 ms latency, 1.6 Mbps down and 0.75 Mbps up. Each sample uses a fresh context. A warm visit navigates twice in that context. Resource Timing covers three seconds after cold startup or 1.5 seconds after warm startup. It can omit interrupted video ranges. Public timings block service workers to isolate HTTP behavior. Separate Playwright tests cover real worker installation, offline navigation, playback and restoration. The archive trace pairs have 181 DOM snapshots each. Synthetic screenshots were sampled separately from the timing runs. Larger screenshots, private data, credentials and browser traces stay out of the repository.

For three samples p90 equals the maximum. Some early runs shared the machine with builds and other tests. The repeat ran after the integration changes, with some desktop startup work overlapping other checks. Treat small differences and extreme values cautiously. These tests do not establish field Core Web Vitals, battery draw, GPU utilization, physical handset performance, hosted email latency, CDN behavior or actual Convex billing. See the [remaining work](backlog.md).
