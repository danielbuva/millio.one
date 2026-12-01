# Verification evidence

The screenshots use synthetic entries in a local production build. Its landing offers sign-in when an authentication backend is configured. The isolated public deployment links to the case study in that position. The mobile views use a 412 × 839 CSS-pixel viewport. The desktop views use 1440 × 1000. The screenshot clock is fixed to December 1, 2026 so the sample dates are repeatable.

| Landing | Journal |
| --- | --- |
| [Desktop](./landing-desktop.jpg) · [Mobile](./landing-mobile.jpg) | [Desktop](./demo-desktop.jpg) · [Mobile](./demo-mobile.jpg) |
| [Mobile reflection editor](./reflection-mobile.jpg) | [Mobile breathing practice in dark appearance](./breathing-mobile-dark.jpg) |

## Local production measurements

Measurements were taken on December 1, 2026, on Apple Silicon running macOS 26.6.2 and Playwright Chromium 159.0.8154.6. Both applications ran on loopback. The historical site used its production CRA build and a local static server with a synthetic, seeded API. The modern app used `next build` and `next start`.

| Median of five cold browser contexts | First contentful paint | Largest contentful paint | Layout shift score | Load event | First-party JS, decoded |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2023 landing | 148 ms | 148 ms | 0 | 138 ms | 347,047 bytes |
| Modern landing | 40 ms | 40 ms | 0 | 58 ms | 481,774 bytes |
| Modern sample journal | 36 ms | 80 ms | 0 | 56 ms | 626,249 bytes |

The sampling window ends two seconds after the load event. JavaScript sizes come from same-origin Resource Timing entries and include prefetches completed during that window. The original landing delivered less JavaScript. Cold browser contexts share the same local server and filesystem caches. These observations do not estimate a remote user's network or device performance. Raw samples are available for the [2023 landing](./legacy-landing.json), [modern landing](./modern-landing.json) and [sample journal](./modern-demo.json).

Opening the daily editor took a median of 48 ms over five runs on the warm sample journal. The probe starts in the click handler and ends on the second animation frame after the first textarea appears. Field INP would require real-user measurements. [Interaction samples](./demo-interaction.json)

A second lab profile used fresh 412 × 839 Chromium mobile contexts, a 150 ms minimum response latency, a 1.6 Mbps download cap and a 0.75 Mbps upload cap. Service workers were blocked for these cold visits and CPU speed was unchanged. Across three runs, the landing's median largest contentful paint was 2,600 ms and the demo's was 2,144 ms. Median layout shift scores were 0.0001 and 0. [Throttled mobile samples](./throttled-mobile.json)

An earlier run of this same network profile measured 4,204 ms for the demo’s median largest contentful paint. Serving a 65,880-byte cover at narrow widths replaced the 475,598-byte desktop file. The final demo median was 2,144 ms. [Earlier measurements](https://github.com/danielbuva/millio.one/blob/b32809ed8db0a7168138cc7947b8fa5c5bb1b219/docs/evidence/throttled-mobile.json) · [Responsive artwork change](https://github.com/danielbuva/millio.one/commit/f1b249cb7a84c6230cb6938b16ac59217349fa23)

## Reproduce

Run from the repository root after installing dependencies.

```sh
pnpm exec playwright install chromium webkit
pnpm build
pnpm test:e2e
pnpm evidence
```

The browser suite starts its own production server on port 4317. Desktop Chromium and mobile WebKit exercise editing, searching, deletion, draft recovery, keyboard mood selection, breathing timing, private-route guards and manifest icons. The Chromium offline check prepares the sample shell online, disables the network, reloads, writes an entry and visits the protected journal fallback.

Axe checks WCAG A and AA rules on the landing, sign-in, light and dark demo, mood form and breathing setup. The suite also checks for horizontal overflow and keyboard activation. Device emulation and automated checks cover only part of accessibility and real-device behavior.

For the signed-in rehearsal, start `pnpm backend:local` in a separate terminal, rebuild the app, and run the dedicated test.

```sh
pnpm build
MILLIO_PRIVATE_E2E=1 pnpm exec playwright test tests/e2e/private.spec.ts --project=desktop
```

The test delivers magic links into a loopback-only synthetic mailbox. It verifies recovery, synchronization across two independent browser contexts, offline queue replay, explicit retention of competing edits, JSON contents, logout draft protection, local-copy cleanup and access revocation after account deletion. Private rehearsals disable tracing, video and screenshots. CI runs the public suite before enabling the local-only backend.

To sample the historical landing again, serve its production CRA build from the [baseline revision](https://github.com/danielbuva/millio.one/tree/1233a84e9af70845d616c4e7de1faeda924ff223) on a loopback port and run `MILLIO_LEGACY_PORT=3804 pnpm evidence`. The same measurement function visits that server in fresh contexts.
