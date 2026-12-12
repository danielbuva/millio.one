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

Select the date on **home** to slide **write** up. On **mood**, select the average mood score to slide **insights** up or the **sit.** button below the tiles to slide **sit** down. On **journey**, select the smiley to open the calendar. Use the opposite arrow to return. Vertical turns are silent. Swipe to turn pages, or use the arrow keys outside interactive controls and scroll panes. Reduced motion follows the device setting.

- **Write** saves a draft as you type. Turn right to keep the page, then open it in journey to read or edit it.
- **Sit** offers a timer from 1 to 20 minutes. Pause to finish early or let the closing bowl sound when time runs out. The journal keeps the time you sat.
- **Writing and sitting** start in silence. Choose rain, ocean, forest or fireplace from the sound menu. The controls fade as you write. [Recording credits](public/ambient/credits.md)
- **Insights** summarizes the past 30 days. It compares mood check-ins with same-day reflection ratings and selected topics when each group has at least two observations.
- **Journey** lets you search by words, feeling, activity and date. Open any entry to bookmark it. **Memories** brings back past writing, including entries from a week, month or year ago. **Year in reflection** illustrates the year and lets you revisit a page from each month. These views use the entries loaded in your browser. Choose **load older entries** for more history.
- **Letters** open in the journal at midnight on the date you choose, using your local time when you seal the letter. Signed-in letters and bookmark changes require a connection. The demo stores letters, including sealed text, in this tab. Use sample text in the demo.

For local private accounts, run `pnpm backend:local` in one terminal and `pnpm dev --hostname 127.0.0.1 --port 4317` in another. The local Convex instance accepts synthetic email addresses through an internal mailbox. [Local sign-in and deployment setup](docs/operations.md)

## How it works

```mermaid
flowchart LR
  ui["Next.js and original page-turn UI"] --> demo["Pages Router demo in session storage"]
  ui --> adapter["App Router private journal adapter"]
  adapter --> auth["Convex Auth"]
  adapter <--> data["Owner-checked Convex functions"]
  adapter <--> drafts["Opt-in IndexedDB drafts and write queue"]
  data --> entries["Structured entries, prompt snapshots, write receipts, bookmarks and letters"]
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
node scripts/perf/budget.mjs
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

The browser suite exercises swipes and page turns, sound preferences and playback, guided reflections, free writing and recovery, timed sits, insights, paced breathing, Journey tools, letter opening and privacy boundaries. The local signed-in suite also exercises two accounts and offline synchronization. See the [verification report](docs/evidence/README.md), [performance results and reproduction steps](docs/performance/preview.md) and [2023 reference reproduction](docs/legacy/baseline.md).
