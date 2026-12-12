# Millio One

Millio One is a personal journal that turns one page at a time. A morning preparation, evening reflection, mood check-in or breathing session follows the original rhythm and language. The 2023 application is the reference for the centered monochrome canvas, DM Sans typography, illustrations, films and recordings.

Visit [Millio One](https://millio.one) or open the [sample journal](https://millio.one/demo). The demo starts with synthetic entries and uses the same screens as the private journal. Its entries stay in the browser tab. [Side-by-side screenshots and verification](docs/evidence/README.md) · [Technical case study](docs/case-study.md)

| The journal on desktop | Breathing on a phone |
| --- | --- |
| <img src="docs/evidence/restored/desktop-home.png" width="560" alt="Millio home in black with the original morning and evening artwork and page-turn arrows"> | <img src="docs/evidence/restored/mobile-breathing-inhale.png" width="200" alt="Millio’s animated breathing ring and inhale cue on a phone"> |

## Run it

Use Node 24 and pnpm 10.34.5. The legacy migration tests also use Python 3.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local landing page](http://localhost:3000). The eye appears first, then the right arrow fades in and opens sign-in. Choose “demo user” there or go [directly to the demo](http://localhost:3000/demo). Use the page arrows or the Left and Right keys when focus is outside an interactive control. The bottom links move between home, mood and journey.

For local private accounts, run `pnpm backend:local` in one terminal and `pnpm dev --hostname 127.0.0.1 --port 4317` in another. The local Convex instance accepts synthetic email addresses through an internal mailbox. [Local sign-in and deployment setup](docs/operations.md)

## How it works

```mermaid
flowchart LR
  ui["Next.js and original page-turn UI"] --> demo["Pages Router demo in session storage"]
  ui --> adapter["App Router private journal adapter"]
  adapter --> auth["Convex Auth"]
  adapter <--> data["Owner-checked Convex functions"]
  adapter <--> drafts["Opt-in IndexedDB drafts and write queue"]
  data --> entries["Structured entries, prompt snapshots and write receipts"]
```

- The original rituals use isolated React components. The shared page wrapper controls keyboard navigation, contextual arrows and the four original page-turn recordings.
- Owner authorization protects every private read and write. Idempotent writes and optimistic version checks allow safe retries and make conflicting text recoverable without overwriting a newer entry.
- Drafts retain the current reflection step. The record keeps original ratings, selected descriptions and influences, readiness, both prompts and answers, and breathing pace. Older migrated documents remain readable.
- The service worker caches the credential-free demo and known static files. The journal can export portable JSON and erase an account. [Privacy model](docs/security.md) · [Migration](docs/migration.md) · [Restore drill](docs/restore-drill.md)

## Verify it

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

The browser suite exercises original page navigation, sound preferences, gated steps, writing and recovery, historical entries, paced breathing and privacy boundaries. The local signed-in suite also exercises two accounts and offline synchronization. See the [verification report](docs/evidence/README.md) and [2023 reference reproduction](docs/legacy/baseline.md).
