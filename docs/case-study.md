# Millio One, restored

Millio One began in 2023 as a personal journal with four rituals. Its key interaction is a pair of long arrows that turn a page, confirm a response, begin a breathing session, or move among home, mood and journey. The same arrows and four recorded page turns give each screen a recognizable feel.

The first modernization retained useful engineering and lost that relationship between the interface and the practice. The recovery started from the original commit. We ran the historical client and its API with a throwaway, seeded SQLite database. Desktop and phone browser runs covered the eye introduction, onboarding, preferences, every morning, evening and mood step, entry browsing and editing, and breathing from setup through completion. [Original baseline](legacy/baseline.md) · [Matched desktop and phone captures](evidence/README.md)

## Porting the product

The restored version carries over the original layouts, markup patterns, illustrations, wording, recordings and prompt catalogs. A shared page wrapper keeps the intended actions local to each screen while the rest of the application stays mounted. It plays the chosen original recording from the initiating gesture and respects mute. Left and Right keys turn pages when focus is outside a control that needs them.

The original desktop book occupied the center of a fixed-width canvas. A phone could display a clipped portion with both arrows outside the viewport. The recovered canvas keeps the same visual hierarchy on desktop and compresses the arrow rails and content on narrow viewports. The breathing ring and original cadence remain central. The guide continues cycling through its four phases and pauses its elapsed clock when the page is hidden.

## Engineering under the pages

| Concern | Original implementation | Restored implementation |
| --- | --- | --- |
| Navigation and rendering | CRA and React Router | Next.js App Router with a static Pages Router demo and one page-turn model for both journals |
| Journal state | Redux and HTTP requests | Typed local interaction state and an owner-scoped Convex subscription |
| Identity | Express, bcrypt and JWT cookies | Convex Auth and verified email links |
| Content | PostgreSQL records and related prompt catalogs | Structured Convex documents with prompt snapshots and preserved source fields |
| Offline use | Browser state during the active page | Recoverable drafts and a versioned write queue on trusted devices |

The reflection wizard writes a draft quietly while the user moves through the original prompts. It records the question text beside each answer and keeps ratings and selections typed. Older records can still be read when a user omitted a readiness answer or the source time zone is unknown. The public demo runs the same interactions against tab-local synthetic data.

An offline write retains its base entry version. A newer edit from another device is visible as a conflict. The owner can read both versions and keep their version as a separate entry. That boundary is covered in a two-browser test, alongside frontend tests that simulate unavailable storage and check that the writer stays on the page.

## Rehearsing a migration and restore

The migration reads source records in a repeatable snapshot and binds each source identity to an existing verified destination owner. It reconciles every expected application field after export. Legacy prompt versions, answers, ratings, descriptions, topics and breathing pace remain recoverable. The available source did not retain every historical time zone. Such records keep their original timestamps and declare UTC.

The restore drill recovers a snapshot into an isolated backend, obtains a new sign-in link, and checks the original owner and entries. Erasure receipts let an operator replay later deletions before opening a restored backend. [Migration runbook](migration.md) · [Restore drill](restore-drill.md)

## What was measured

The comparison uses matching desktop and mobile viewports and a fixed reference date. At desktop size the original home canvas measured 597 CSS pixels wide and the restoration measured 600. At phone size both arrows moved onto the screen. Local cold-context samples measured a median 148 ms to first paint for the original landing and 32 ms for the restoration. The restored landing loaded 482 KB of decoded JavaScript in that sample, up from 347 KB. Those results describe the opening scene on the test host. [Reproducible verification](evidence/README.md)

The most valuable acceptance tests came from watching the old app. The left arrow on breathing setup returns to the entry that opened it. A failed write keeps the writer on their current question. Both details are easily missed when the workflow is described only as a set of screens.
