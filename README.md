# Millio One

Millio One is a personal journal for a morning intention, an evening reflection, a quick mood check-in, or a few minutes of breathing. The original app dates to 2023. This edition brings its four practices into a responsive, installable journal with recoverable drafts and private synchronization.

**[Open the sample journal](https://millio-one-demo.vercel.app/demo)** · [Public landing](https://millio-one-demo.vercel.app) · [Technical case study](docs/case-study.md)

The public demo uses synthetic entries and runs in the current browser tab. It needs no account and has no connection to a production journal database. Try editing a reflection, reviewing mood history, or timing a breathing session. The original domain is `millio.one`. This release is hosted separately while its existing production resources are preserved.

![Desktop journal showing the morning prompt, an engraved river landscape and a dated entry history.](docs/evidence/demo-desktop.jpg)

<p>
  <img src="docs/evidence/demo-mobile.jpg" width="230" alt="Today on mobile, with a bottom navigation bar." />
  <img src="docs/evidence/reflection-mobile.jpg" width="230" alt="A guided reflection editor with optional title and two prompts." />
  <img src="docs/evidence/breathing-mobile-dark.jpg" width="230" alt="The breathing practice in dark appearance on a mobile screen." />
</p>

## Run it

Use Node 24, pnpm 10.34.5, and Python 3 for the migration tests.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local sample journal](http://localhost:3000/demo). For private accounts, run `pnpm backend:local` in a clean checkout, then `pnpm dev --hostname 127.0.0.1 --port 4317` in a second terminal. The local Convex Auth integration uses a synthetic mailbox so the verification suite can exercise a real email-link flow without sending mail. [Deployment and environment configuration](docs/operations.md)

## How the journal fits together

```mermaid
flowchart LR
  web["Next.js on Vercel"] --> sample["Demo in session storage"]
  web --> journal["Private journal in the browser"]
  journal --> auth["Convex Auth"]
  auth --> email["Sign-in email"]
  journal <-->|"Reactive reads and versioned writes"| functions["Owner-checked Convex functions"]
  functions --> data["Indexed journal documents"]
  journal <-->|"Trusted-device opt-in"| drafts["IndexedDB drafts and pending writes"]
```

- **Journal data** lives in a typed Convex schema. History is indexed by owner and time. Full-text search includes owner equality inside the search query. Only the mood view needs a mood-series subscription. Entry dates retain their recorded time zone. The schema and authorization helpers are in [convex/](convex).
- **Writing** stays local while the editor is open. On a trusted device, drafts and pending operations survive refreshes. Finishing an entry queues a stable operation with its original version. Concurrent edits present both versions. The user can retain a separate copy. [Offline implementation](lib/journal) · [Client adapters](hooks/journal)
- **Privacy** starts with verified ownership on the server. There is no shared demo account. Private responses opt out of shared caching, and the service worker caches only the public shell and allowlisted static assets. The app supports portable JSON export and account erasure. The service can read entries for synchronization and search. [Privacy model and limits](docs/security.md)
- **2023 data** has a read-only export, explicit verified owner bindings, prompt snapshots and full target reconciliation. All migrations and restore rehearsals used synthetic accounts. [Legacy baseline](docs/legacy/baseline.md) · [Migration guide](docs/migration.md) · [Restore drill](docs/restore-drill.md)

## Verify it

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm audit --prod --audit-level=high
pnpm build
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

With the local backend running and its URL present at build time, run `MILLIO_PRIVATE_E2E=1 pnpm exec playwright test tests/e2e/private.spec.ts --project=desktop`. It exercises two authenticated browser contexts, an interrupted write, synchronization, conflicting revisions, export, recovery and permanent deletion. CI builds the credential-free demo first and then rehearses private accounts with its own local backend. [CI workflow](.github/workflows/verify.yml) · [Screenshots, accessibility checks and performance measurements](docs/evidence/README.md)

## Deployment status

The public release is an isolated demonstration. Operating a private production service also requires a verified sender, a Convex deployment with quota available, DNS control and a retained erasure ledger for disaster recovery. Cold-launch access to private entries requires online identity verification. Device copies and exports are readable by anyone with access to that browser profile or file. Hosted private accounts, real customer migrations, production email delivery and a domain cutover are outside the demonstrated deployment. [Operations and rollback](docs/operations.md) · [Prioritized release backlog](docs/backlog.md)
