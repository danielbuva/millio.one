# Modernizing a journal without losing its history

Millio One began in 2023 with four ways to spend a few minutes with yourself. A morning or evening check-in posed questions. Mood used a five-point scale. Breathing offered a guided session. History brought those moments together by day. Those interactions gave the modernization its acceptance criteria. [Try the isolated sample journal](https://millio-one-demo.vercel.app/demo)

## Establishing the baseline

The original used Create React App, React Router, Redux, Express, Sequelize and PostgreSQL. Its repository contained 268 commits through the modernization baseline. The original screenshots, API wiki, actual handlers, nine migrations and seeded check-ins all contributed different evidence. Running the old client and server against a disposable SQLite database exposed behaviors that a screenshot could not convey. A separate PostgreSQL 17 rehearsal tested the migration against the original production database engine.

The two answers in a reflection refer to a particular prompt version. Replacing that version with today's prompt would change the meaning of someone's answer. The new entry therefore carries the displayed prompt with the response. The importer also retains the raw source-shaped record and its relationships. A missing historical time zone is recorded as UTC, with the limitation documented. [2023 baseline and gallery](legacy/baseline.md) · [Migration evidence](migration.md)

## The two architectures

| Responsibility | Original | Modern edition |
| --- | --- | --- |
| Navigation and rendering | CRA, React Router, client-rendered screens | Next.js App Router, static public routes and focused interactive journal views |
| Application state | Redux store and thunk-driven fetches | Reactive Convex subscriptions, component state and a small journal adapter |
| Data and identity | Sequelize tables, Express routes, bcrypt and JWT cookies | Convex Auth email links, validated documents, transactions and indexed owner checks |
| Demonstration | Shared demo login | Synthetic, tab-scoped journal with no backend connection |
| Offline writing | No durable outbox identified in the original source | Optional IndexedDB drafts, replayable commands and explicit conflict review |

Moving to Convex removed the separately hosted Express process. It also moved a responsibility into application code. Every private read and write now checks the authenticated owner. The cross-user tests address that boundary directly, including an identical entry identifier in two accounts. The app subscribes to the active reading view and requests older history in bounded pages. The prototype's list of moods is now searchable history plus a deterministic view of the last 30 calendar days. No interpretation of a person's mental health is inferred from a score.

## What happens when two devices edit the same page?

Consider one writer with a phone and a laptop. Both have version 3 of an entry. The laptop goes offline. Its editor persists the local draft when the user has enabled device storage. Finishing the entry atomically replaces that draft with a pending command. Meanwhile, the phone saves version 4.

On reconnection, the laptop submits its original operation ID and base version. The server checks ownership first. If it already acknowledged that command, it returns the receipt. Otherwise, version 3 cannot replace version 4. The interface shows both texts and offers to retain the laptop's draft as a separate entry. Other entries can continue synchronizing while that decision is pending. A browser acceptance test runs this sequence across two real authenticated contexts and verifies the resulting JSON export. [Transaction implementation](../convex/journal.ts) · [Outbox state transitions](../lib/journal/queue.ts) · [Browser acceptance test](../tests/e2e/private.spec.ts)

The local store is an explicit privacy decision. A shared computer should leave as little behind as possible. A private phone can benefit from draft recovery. The service worker never takes custody of authenticated pages. A cold offline start asks the user to reconnect before trusting a private identity. Device eviction and access to an unlocked browser profile remain limitations.

## Migrating ownership and proving recovery

Legacy credentials did not transfer by default. A source user must be explicitly bound to a verified destination identity. The shared historical demo remains withheld. In the synthetic PostgreSQL rehearsal, five source entries yielded four personal entries and one held demo entry. A fresh Convex export matched the expected application fields and owners, including the original timestamps and linked prompt content.

A second drill exercised a different failure mode. An old backup can restore an entry someone has since asked to erase. The application writes small erasure receipts, and the restore procedure replays them on an isolated target before accepting traffic. The drill verified a fresh sign-in, preserved owner IDs, an idempotent retry, account and individual-entry erasures, and empty re-registration of an erased identity. Keeping the latest receipts outside the affected deployment remains an operational requirement. [Restore results and reproduction](restore-drill.md)

## Design and measured outcomes

The redesign keeps the original sparse writing surface, mood faces and guided rhythm. The eye in the wordmark recalls the original landing animation. A pine-and-terracotta palette, locally served type and a generated woodcut-style landscape give the journal its printed-field-guide appearance. On a narrow screen the primary actions sit above the bottom navigation. Optional prompts stay out of the way until the writer wants them. Breathing uses a monotonic clock, supports pausing, and respects reduced motion. [Original screens](legacy/original-screens.jpg) · [Modern desktop and mobile views](evidence/README.md)

In five cold desktop browser contexts on the same machine, median first and largest contentful paint were both 148 ms on the historical landing and 40 ms on the modern landing. Both had a median layout shift score of zero. The modern landing delivered 481,774 decoded bytes of first-party JavaScript, against 347,047 in the original. Faster local paint came with a larger JavaScript baseline. Disabling speculative journal prefetches and preloading local fonts helped keep work off the signed-out path.

On the 412-pixel mobile test viewport, the initial demo downloaded a 475,598-byte copy of the landscape to fill a small illustration panel. A 65,880-byte crop preserved the composition. With the same 1.6 Mbps download cap and 150 ms minimum latency, median demo largest contentful paint fell from 4,204 ms to 2,144 ms across three runs per version. These localhost experiments use emulated devices and network conditions. Field performance and user adoption remain unmeasured. [Measurement method and final samples](evidence/README.md) · [Before the mobile image change](https://github.com/danielbuva/millio.one/blob/b32809e/docs/evidence/throttled-mobile.json)

<details>
<summary>Artwork provenance</summary>

The built-in image generation tool produced the [desktop landscape](../public/art/daybreak.webp). The [pocket version](../public/art/daybreak-pocket.webp) is a smaller crop of the same image. Both are bundled with the application. They were created without using any journal entries or user photographs.

Generation prompt:

> Illustration-story. Create one exceptional wide landscape print for the inside of a contemporary personal field journal. Wide horizontal 3:2 frame. Hand-pulled woodcut / antique Japanese landscape print on uncoated cream book paper. A still serpentine river curls through layers of densely hatched pine-forest hills in muted deep pine ink and dusty sage. In mid distance a small burned vermilion sun hangs above pale mist. Asymmetrical composition, a clearly discernible gnarly pine tree with carved individual branch marks and reed grasses in foreground at right, an open pale river on the left and center. Extraordinary fine engraved cut lines, irregular ink, soft paper fibers, tactile and contemplative, a limited four-ink palette. Rich and detailed, with strong foreground/background separation. Edge to edge illustration, no mat, no border, no book mockup, no captions, absolutely no text or lettering.

</details>

## What the rehearsals changed

- Testing two browsers led to a revision check on paginated export so an edit during download cannot quietly produce a mixed snapshot.
- Testing storage failures made the distinction between an unsaved on-screen buffer and a durable draft visible. The editor can rescue its text when a browser denies storage.
- Testing restoration identified work that a database snapshot alone cannot recover, including queued purges and revocations that happened after backup. Keeping both the code revision and independent erasure records matters as much as the archive.

The deployment documented here is the standalone public demo. No real account, historical production row, sender domain, or production DNS record was used for these results. [Release boundaries and next steps](backlog.md)
