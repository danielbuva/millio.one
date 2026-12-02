# Moving a historical journal

The migration reads a consistent PostgreSQL snapshot, builds one private Convex document per journal entry and compares a fresh Convex export with independently regenerated expectations. A source freeze and an isolated, empty destination make reversal possible without merging competing writes. The owner confirmed that production resources exist and requested an isolated public demonstration. The rehearsal used synthetic records throughout. Production availability, schema, contents and account recovery remain unverified. [2023 inventory](legacy/baseline.md)

## What moves

Each document gets a stable key such as `legacy-daily-17`. The four source tables have independent integer sequences. Prefixing by type prevents collisions. Ownership comes from a reviewed account map. The converter copies both written responses, snapshots their questions, converts the original 0–4 rating into the displayed 1–5 value, and records selections and secondary ratings as guided answers. A breathing entry retains its elapsed seconds and original pace. Legacy presets 3/4/5 used 5/4/3 seconds per phase, respectively.

The application stores epoch milliseconds. A private `legacy` field retains the exact source row, child rows, source IDs, prompt records and timestamp strings, including any sub-millisecond precision. This field survives subsequent edits and appears in the owner's portable JSON export. Deleting the migrated entry removes it with the document. The full prompt catalog stays in the protected source archive. The explicit profile step restores the display name and mute flag of each verified owner. The verified mailbox remains the authentication identity.

The original server chose the last origin in a result set without an explicit sort. The converter uses ascending primary key, preserving all original origins and their IDs. This reconstructs a deterministic topic-based question. When multiple topics existed, the exact question previously shown cannot always be established. The original database also lacked journaling time zones. UTC represents an unknown historical capture zone. The original instant is retained.

## Establish ownership before cutover

The old application issued its own signed JWT cookie and used bcrypt via `bcryptjs`. The modern application uses Convex Auth email magic links. Old sessions and password hashes cannot authenticate through this method. The pinned Convex Auth password component supports Argon2id and its older scrypt format. It provides no automatic bcrypt conversion. The source export intentionally excludes all password hashes. [Original authentication implementation](https://github.com/danielbuva/millio.one/blob/1233a84e9af70845d616c4e7de1faeda924ff223/backend/routes/services/auth.server.js) · [Convex Auth](https://docs.convex.dev/auth)

1. A trusted operator verifies control of the old account, for example through a fresh sign-in to the original service. Legacy registration did not verify the mailbox. A matching email address alone cannot authorize a transfer.
2. Have that owner complete a fresh magic-link sign-in at the intended destination using the same mailbox. Record the numeric source ID, new Convex user ID and an opaque attestation reference in a restricted mapping file. Keep evidence offline. The internal preflight checks that the destination account exists, is active and owns the verified primary address corresponding to the old record.
3. Put the shared legacy demo and every unresolved account on hold. An unresolved address change, unavailable sign-in or disputed account requires independent recovery evidence. Keep those journals in the protected archive. Every source account must have either a reviewed binding or an explicit hold. The converter rejects duplicate assignments and any attempt to bind the original shared demo.
4. Keep destination access limited to the recovery flow until verification finishes. Authentication changes, account deletion, new journals and cutover during the import would invalidate the preflight.

See the [synthetic mapping](../fixtures/legacy/bindings.json) for both shapes. Its illustrative IDs suit the offline rehearsal only. Cloud preflight needs actual IDs from that deployment.

## Rehearsal and cutover

Work in an access-restricted directory outside the repository on an encrypted volume. Use `umask 077` before redirecting output. Use an authenticated, read-only database role and verified TLS. The SQL needs SELECT on nine tables in the original schema. Retrieve passwords through the PostgreSQL service configuration or an OS credential store. Keep backups, the ownership map and journal payloads out of shell arguments, Git, support tickets and CI artifacts.

1. Save a restorable original database backup and rehearse restoring it to a separate environment. Freeze application writes during the final capture. The snapshot script uses a repeatable-read, read-only transaction with counts and a completion marker. It reads each source table, so large databases should be exported from a restored copy during maintenance. The offline converter holds this snapshot in memory and targets the original personal journal's scale.
2. Create a fresh destination with the schema and indexes deployed. Register and attest the approved new accounts there. The destination `entries` table must be empty. Keep an encrypted snapshot of its pre-import authentication state. Isolate the destination until approval to cut over.
3. Prepare and verify using the commands below. Set `REPO` to this checkout, `PRIVATE` to the protected directory, and `TARGET_ENV` to an **absolute path** to the intended Convex environment file inside its own project directory. Local deployments keep their database state beside that file. The PostgreSQL service named `millio_archive` should refer to the original source or a restored copy.

```sh
umask 077
psql 'service=millio_archive' -XqAt -v ON_ERROR_STOP=1 -v legacy_schema=public \
  -f "$REPO/scripts/migration/snapshot.sql" > "$PRIVATE/source.jsonl"

python3 -B "$REPO/scripts/migration/journal.py" check-owners \
  "$PRIVATE/source.jsonl" "$PRIVATE/bindings.json" "$TARGET_ENV"
python3 -B "$REPO/scripts/migration/journal.py" prepare \
  "$PRIVATE/source.jsonl" "$PRIVATE/bindings.json" "$PRIVATE/entries.jsonl"

cd "$(dirname "$TARGET_ENV")"
pnpm exec convex import --env-file "$TARGET_ENV" --table entries "$PRIVATE/entries.jsonl"
python3 -B "$REPO/scripts/migration/journal.py" apply-profiles \
  "$PRIVATE/source.jsonl" "$PRIVATE/bindings.json" "$TARGET_ENV"
pnpm exec convex export --env-file "$TARGET_ENV" --path "$PRIVATE/after.zip"
python3 -B "$REPO/scripts/migration/journal.py" verify \
  "$PRIVATE/source.jsonl" "$PRIVATE/bindings.json" "$PRIVATE/after.zip"
python3 -B "$REPO/scripts/migration/journal.py" verify-profiles \
  "$PRIVATE/source.jsonl" "$PRIVATE/bindings.json" "$PRIVATE/after.zip"
```

Proceed only after each command succeeds. A partial PostgreSQL output lacks the trailer and fails validation. Preparation creates a mode-0600 file atomically and refuses an existing path. Convex import uses its default empty-table requirement. Repeating the import on a populated table failed safely in rehearsal. A CLI disconnect can leave an import running. Inspect its status and run full readback before retrying. Start a new rehearsal destination for a changed plan. [Convex import semantics](https://docs.convex.dev/database/import-export/import)

4. Compare readback counts and every application field. The checker ignores Convex's assigned document ID and creation time, normalizes whole-valued float64 fields and matches by legacy key. Missing rows, duplicate rows, changed text, stale timestamps, broken prompt links or reassignments fail verification. Compare held counts too. Rebuild the lifetime mood totals for each imported owner if a total was initialized before the import. Run the internal `moodStats:rebuild` mutation from the intended Convex deployment with `ownerId` set to that verified account. Sign into representative approved accounts and inspect the mood overview, entry details and export before changing routing.
5. Keep the original database and backups until the operator's retention and recovery commitments are satisfied. Before any new destination writes, rollback consists of returning the application route to the original system. After new writes are accepted, freeze both systems and export the destination first. Reconcile newer entries, edits and deletions per owner before reopening either system. Automated reverse merging of live edits is outside this importer. Never blindly restore an older snapshot over an active journal. [Convex backup and restore](https://docs.convex.dev/database/backup-restore)

## Evidence

The bundled synthetic fixture came through the actual nine 2023 Sequelize migrations on PostgreSQL 17. It has three identities, five journal entries, six related selection rows and three prompt records. The fixture includes equal integer keys in different entry tables, independent owners, empty and false readiness, a multiline answer, two instants in a repeated daylight-saving hour and a fractional timestamp. Four journal entries migrated, with the shared demo entry held. A disposable local Convex deployment verified the two synthetic identities through magic links. An export after import matched the prepared documents and owners. These counts characterize only this rehearsal.

```sh
python3 -B -m unittest discover -s tests/migration
pnpm exec vitest run tests/migration/legacy.test.ts
```

The bundled offline mapping works without credentials for `prepare`. Each run needs a new output path. Verification of a real archive requires the original database, independent recovery evidence, a confirmed destination and an approved production cutover.
