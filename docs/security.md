# Privacy and security model

The protected assets are journal prose, mood histories, account ownership, drafts, exports, and credentials. A signed-in owner may read and change their own entries. A separate synthetic demo is available without authentication. Application operators with privileged deployment access can technically read the database.

## Access boundaries

- Next.js serves the public landing and demo without loading private records. Its Auth integration handles session cookies. Route guards improve navigation. The server-enforced access boundary lives in every public Convex function that accesses private data.
- The ownership helper derives the current user from Convex Auth and rejects deleted or missing users. Where a device supplies its expected owner, the function checks it against the actual session. Identifiers, pagination cursors, search terms and document keys confer no access. Journal lookup and search restrict the owner as part of the index operation.
- The browser sends bounded, validated content, an operation ID, an entry key and a base version. The mutation evaluates the owner, receipt and current revision in a transaction. A stale version returns the owner's current entry for comparison.
- New and returning accounts prove possession of their mailbox using a browser-bound magic link. Recovering access requires the same inbox or the separately reviewed legacy migration. Legacy bcrypt hashes, shared demo credentials and JWTs are excluded from the new login flow.
- The local auth harness accepts synthetic addresses on a loopback backend and origin. Its mailbox can be read only by internal/admin functions. Production mail goes through the Auth email integration. Authentication emails contain a sign-in link. The email provider receives no journal text.
- The app has no advertising, session recording, analytics SDK or journal-analysis integration. Journal routes and auth responses request private, no-store handling. Personal text is never placed in search URLs, document titles, crash-report submissions, or application log statements. Avoid adding raw arguments, exports, database rows, email links, screenshots of live accounts or request bodies to telemetry. Provider access and infrastructure-level metadata remain outside the application's control.

## On the device

Journey search and mood comparisons run over loaded entries in the browser. The search filters stay in memory. Unsealed letter drafts survive turns within the journal and disappear on reload. Signed-in bookmark and letter changes require a connection. The demo keeps even sealed letter bodies in the tab’s session storage.

For a signed-in account, the server stores the letter body when it is sealed. A scheduled function opens it at the chosen midnight, calculated in the device’s time zone at sealing. Until then, journal reads and exports include only its identifier and dates. A connected journal can ask the server to open overdue letters after a restore. Letters stay inside Millio and generate no email.

Private history stays in memory by default. If the user opts in on a trusted device, IndexedDB holds drafts, pending operations, and up to 24 recent entries for the authenticated owner. Another account does not inherit those records. Ordinary sign-out clears the account’s local store after checking unfinished work. If browser storage is inaccessible, the user may explicitly end the online session or complete a confirmed online account deletion after a failed cleanup. Millio retries the device cleanup before continuing. The interface explains how to clear remaining site data from the browser. On-screen drafts can be lost when the tab closes. A fresh offline launch presents a reconnect page before admitting a private account. An already authorized tab can continue writing and can read the recent local copy while disconnected. Memory-only drafts require the active signed-in tab. Closing it or reloading through sign-in can release those drafts. The editor explains trusted-device recovery before writing. Browsers can evict storage. Locally cached data is not an independent backup.

The service worker caches the public demo shell and an allowlist of static build assets. A private session, API response, journal document or authentication redirect must never enter its Cache Storage. Demo changes live in the tab's session storage. A duplicated tab can inherit a browser-provided copy. Closing the demo session ordinarily discards its edits, subject to browser session restoration.

## Encryption and erasure

Hosted Convex describes 256-bit AES encryption at rest, including search indexes, and encryption in transit. This protects against different threats from owner authorization. The application processes plaintext on the backend for full-text search. An unlocked browser profile, malicious extension or privileged operator can read accessible entries. Local drafts and user exports have no application-level encryption. Require HTTPS in production and secure the underlying device. [Convex security](https://www.convex.dev/security)

End-to-end encryption would require client-held keys, multi-device recovery and a different search architecture. A mailbox reset alone could no longer recover a lost content key. No end-to-end encryption guarantee applies to this release.

Permanent account deletion requires explicit confirmation. The backend closes access first, revokes sessions and detaches the verified email, then deletes entries, receipts, bookmarks and letters in bounded batches. The erasure ledger retains opaque record identifiers and timestamps so an older backup can honor subsequent deletions. Convex Auth can retain an opaque created-user identifier. The application sweeps old queued authentication emails daily, with a 24-hour age threshold. External email-provider retention is separate. User downloads and device copies on disconnected devices fall outside remote erasure. Backups can retain old data until expiration. Quarantine restores and replay deletion decisions before exposing a restored deployment. [Operations and recovery](operations.md)

## Verification

The test suite creates separate owners, reuses the same entry key across accounts, exercises history, search, moods, writes, deletes and owner changes, and checks denial or isolation at the Convex function boundary. Browser tests use synthetic text exclusively. The test suite and the documented limits together describe the evidence available for this release. [Server tests](../tests/convex) · [Offline tests](../tests/journal) · [Browser tests](../tests/e2e)
