# Restoration verification

The reference is commit `1233a84` running its original React client and Express API with seeded SQLite. The restored app uses a local Next.js production build and the isolated demo data source. Both sets of screenshots use Chromium, Los Angeles local time and a fixed journal date of August 20, 2023. Desktop is 1440 × 900 CSS pixels and the phone is 390 × 844. Journal histories use synthetic fixtures, so row text and counts can differ. Moving video and breathing frames can also land at different points in a phase.

| Scene | Desktop | Phone |
| --- | --- | --- |
| Eye-only opening | [2023](reference/desktop-landing-eye-only.png) · [Restored](restored/desktop-landing-eye-only.png) | [2023](reference/mobile-landing-eye-only.png) · [Restored](restored/mobile-landing-eye-only.png) |
| Arrow reveal | [2023](reference/desktop-landing-eye.png) · [Restored](restored/desktop-landing-eye.png) | [2023](reference/mobile-landing-eye.png) · [Restored](restored/mobile-landing-eye.png) |
| Home | [2023](reference/desktop-home.png) · [Restored](restored/desktop-home.png) | [2023](reference/mobile-home.png) · [Restored](restored/mobile-home.png) |
| Mood overview | [2023](reference/desktop-mood.png) · [Restored](restored/desktop-mood.png) | [2023](reference/mobile-mood.png) · [Restored](restored/mobile-mood.png) |
| Journey | [2023](reference/desktop-journey.png) · [Restored](restored/desktop-journey.png) | [2023](reference/mobile-journey.png) · [Restored](restored/mobile-journey.png) |
| Morning writing | [2023](reference/desktop-morning-04-writing.png) · [Restored](restored/desktop-morning-04-writing.png) | [2023](reference/mobile-morning-04-writing.png) · [Restored](restored/mobile-morning-04-writing.png) |
| Evening rating | [2023](reference/desktop-evening-01-rest.png) · [Restored](restored/desktop-evening-01-rest.png) | [2023](reference/mobile-evening-01-rest.png) · [Restored](restored/mobile-evening-01-rest.png) |
| Evening feelings | [2023](reference/desktop-evening-04-feelings.png) · [Restored](restored/desktop-evening-04-feelings.png) | [2023](reference/mobile-evening-04-feelings.png) · [Restored](restored/mobile-evening-04-feelings.png) |
| Mood rating | [2023](reference/desktop-mood-01-rating.png) · [Restored](restored/desktop-mood-01-rating.png) | [2023](reference/mobile-mood-01-rating.png) · [Restored](restored/mobile-mood-01-rating.png) |
| Breathing setup | [2023](reference/desktop-breathing-settings.png) · [Restored](restored/desktop-breathing-settings.png) | [2023](reference/mobile-breathing-settings.png) · [Restored](restored/mobile-breathing-settings.png) |
| Breathing inhale | [2023](reference/desktop-breathing-inhale.png) · [Restored](restored/desktop-breathing-inhale.png) | [2023](reference/mobile-breathing-inhale.png) · [Restored](restored/mobile-breathing-inhale.png) |

The [original captures](reference/) include 52 scenes at each viewport. The [restored captures](restored/) show 42 corresponding scenes, including every reflection step, breathing completion, sign-in, preferences and entry review. The opening uses the original eye assets and arrow timing. The restored arrow takes visitors straight to login. The local signed-in suite exercises the verified name and focus steps after the email link. The public preview shows an availability message on the sign-in page and uses synthetic data.

At desktop size, the home canvas measured 597 CSS pixels wide in the original and 600 in the restoration. The home arrow hit areas grew from 24 px to 44 px tall around the same vertical center. At 390 px, the original home's arrow hit areas started at x = −180 and x = 493. The restored arrows start at x = 0 and x = 351 and remain on screen. Within a reflection, the progress indicator and question start at consistent heights on each page. The rating controls share the arrows' vertical midpoint. [Reference geometry](reference-geometry.json) · [Restored geometry](restored-geometry.json)

## Browser and backend acceptance

Desktop Chromium and phone-sized WebKit checks cover circular arrows and keyboard focus, all four page-turn sounds and mute, complete guided rituals, prompt and rating rules, draft recovery when storage fails, journey details and editing, and breathing timing and controls. Axe checks run on representative dark and light screens. Chromium also checks offline demo creation and the service worker's private-page exclusion. These are browser-emulated phone checks. Physical-device, native installation and screen-reader checks remain open.

The authenticated Chromium tests use a real isolated local Convex instance with a synthetic mailbox. They cover returning users, account recovery, cross-device changes, offline queue replay, version conflicts, portable JSON export, logout and account erasure after a device-storage failure. Unit and integration tests cover persisted entry structure, ownership and migration. The hosted review alias was checked in a signed-out browser.

## Production build measurements

These samples ran on loopback on Apple Silicon in Playwright Chromium 159.0.8154.6. The 2023 landing used the original production CRA bundle and a synthetic API. The restoration at `ca1597e` used `next build` and `next start`. The first two rows compare separate local runs on the same host. They characterize those runs under these conditions.

| Median of five cold browser contexts | First contentful paint | Largest contentful paint | Layout shift score | Load event | First-party JS, decoded |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2023 landing | 148 ms | 148 ms | 0 | 138 ms | 347,047 bytes |
| Restored landing | 32 ms | 32 ms | 0 | 64 ms | 482,429 bytes |
| Restored demo | 32 ms | 32 ms | 0 | 69 ms | 671,353 bytes |

The two-second post-load sample includes same-origin prefetches that completed during the window. The landing's paint measures the opening scene. The next page is part of a deliberate animation. Its delivery time and actual user interaction latency are separate metrics. The restored landing delivered more JavaScript than the original in this sample. [Original landing](legacy-landing.json) · [Restored landing](modern-landing.json) · [Restored demo](modern-demo.json)

A second profile used fresh 412 × 839 Chromium mobile contexts, 150 ms minimum response latency, 1.6 Mbps download, 0.75 Mbps upload and unchanged CPU speed. Service workers were blocked. Across three runs, median largest contentful paint was 540 ms on the landing and 640 ms on the demo. Median layout shift scores were 0 and 0.0008. These figures include the introductory eye or initial journal canvas. [Throttled mobile samples](throttled-mobile.json)

## Reproduce

Start the original on loopback with an empty synthetic database using the [2023 baseline instructions](../legacy/baseline.md). In the restored checkout, run the capture script for both viewport sizes. It writes to the system's temporary directory under `millio-reference-captures` unless `MILLIO_CAPTURE_DIR` is set.

```sh
pnpm exec playwright install chromium webkit
node tests/e2e/capture-original.mjs desktop
node tests/e2e/capture-original.mjs mobile
node tests/e2e/reference-geometry.mjs
NEXT_PUBLIC_CONVEX_URL= pnpm build
NEXT_PUBLIC_CONVEX_URL= pnpm test:e2e
NEXT_PUBLIC_CONVEX_URL= pnpm evidence
```

For the signed-in rehearsal, leave `pnpm backend:local` running in a separate terminal and build with its generated environment. The browser harness starts its production frontend on port 4317. It disables signed-in screenshots, video and traces.

```sh
pnpm build
MILLIO_PRIVATE_E2E=1 pnpm exec playwright test tests/e2e/private.spec.ts tests/e2e/onboarding.spec.ts --project=desktop
```
