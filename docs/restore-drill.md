# Restore a journal and its owner

On December 1, 2026, the pinned Convex CLI restored a full application snapshot into a second, freshly initialized local deployment. A synthetic reader signed in with a fresh email link and received the same owner ID and entries. The rehearsal used the local mail sink and two disposable databases.

## Reproduce the result

From the repository root on macOS or Linux with Node 24–26 and pnpm installed:

```sh
pnpm install --frozen-lockfile
node scripts/restore-drill.mjs
```

The script creates temporary private directories, copies the backend application, accesses two anonymous Convex instances on separate loopback URLs, and removes its databases, snapshots and processes when it finishes. The first run may download the local Convex binary. Existing deployment settings and account credentials are excluded from the subprocess environment. The two test addresses use `example.invalid`. Run the drill on a trusted host. The Convex local binary listens on all interfaces by default, even though the drill only connects to 127.0.0.1.

| Check | Observed result |
| --- | --- |
| Create source records | Two verified owners, four entries, three belonging to the retained owner |
| Export, then import into an empty deployment | The original journal IDs, complete entry contents, versions, time zones, occurrence and update timestamps survived comparison |
| Sign in on the restored deployment | A fresh link for the retained email resolved to its original owner ID |
| Retry an acknowledged create after recovery | Its original operation ID returned version 1 and the count stayed unchanged |
| Apply two erasures made after the snapshot | Replaying each receipt twice removed a single entry and a separate account with its entry |
| Queue an old create for the erased entry | The server reported a conflict, with no current entry |
| Verify the account purge | The original owner row disappeared. Verifying that address again created a new owner with an empty history. Both surviving entries belonged to the retained owner |

The exercise used a small local dataset. It establishes compatibility of the released schema, auth components and backup format. Recovery time, production-scale cost, external email delivery and disaster recovery in a particular cloud region still require an operator rehearsal.

## Keep the deletion record current

An older snapshot contains information that people may since have erased. Each account or entry deletion writes an administrative receipt in the same transaction. Receipts carry an opaque owner ID, a deletion time, and, for an entry, its opaque entry ID. Protect receipts as private data. Retain them for the lifetime of any backup that could reintroduce that data.

Save complete copies of both receipt streams to restricted encrypted storage outside the deployment. During a planned cutover, pause writes at the source, take the final copies, and record their checksums before moving traffic. If the source is unavailable during an incident and the latest erasures cannot be accounted for, keep the restore isolated. Choose an export cadence, owner and independent retention location before accepting production journals. The repository ships no external backup credentials or scheduled exports.

The following example uses the pinned CLI, Bash and `jq`. Set `SOURCE_DEPLOYMENT` to the verified source deployment name and `RECEIPT_DIR` to a new directory on the protected backup volume. A failed export leaves only an incomplete temporary file for that stream.

```bash
set -euo pipefail
umask 077
mkdir "${RECEIPT_DIR:?use a new protected directory}"
for stream in erasures entryErasures; do
  cursor=null
  output="$RECEIPT_DIR/$stream.jsonl"
  : > "$output.partial"
  while true; do
    args=$(jq -cn --argjson c "$cursor" '{paginationOpts:{numItems:50,cursor:$c}}')
    page=$(pnpm exec convex run --deployment "${SOURCE_DEPLOYMENT:?}" "account:$stream" "$args")
    jq -c '.page[]' <<< "$page" >> "$output.partial"
    if jq -e '.isDone' <<< "$page" >/dev/null; then break; fi
    cursor=$(jq -c '.continueCursor' <<< "$page")
  done
  mv "$output.partial" "$output"
done
```

## Restore before opening access

1. Record the snapshot time and digest, Git commit, lockfile, component versions and deployment identity. Treat the unencrypted ZIP as raw private journal and authentication data. Protect it on an encrypted volume with restricted access. Use a managed secret store for the environment configuration.
2. Deploy that code revision to an empty isolated target and set its own configuration. Disable real email delivery while rehearsing. Import the full ZIP using `pnpm exec convex import --deployment "$RESTORE_DEPLOYMENT" "$SNAPSHOT_PATH"`. The drill uses the default import mode, which fails on affected populated tables. The full export command is `pnpm exec convex export --deployment "$SOURCE_DEPLOYMENT" --include-file-storage --path "$SNAPSHOT_PATH"`. [Convex export](https://docs.convex.dev/database/import-export/export) · [Convex import](https://docs.convex.dev/database/import-export/import)
3. Verify the target's identity and the integrity of the external receipt files. Run the replay below only in the isolated restored target. The operator commands reapply the requested erasures there. Replaying all receipts also restarts a purge whose scheduled follow-up was pending at the snapshot.
4. Check that purges completed, compare expected per-owner counts and entry contents, then exercise fresh login with reserved synthetic accounts. Account re-registration must produce an empty journal after erasure. Before making a restored deployment reachable, review sessions and email challenges inherited from the snapshot. A rollback may revive a session that was signed out after the backup. Invalidate restored sessions and require fresh links when recovering service, with the service owner's approval.
5. Reconcile new or updated entries since the snapshot with a later trusted recovery source where available. Restoring a snapshot alone can lose those changes. Keep the previous deployment isolated and available until recovery has been accepted. If reconciliation fails, leave the prior healthy application serving and discard the isolated candidate.

```bash
set -euo pipefail
for mapping in 'entryErasures replayEntryErasure' 'erasures replayErasure'; do
  read -r stream operation <<< "$mapping"
  while IFS= read -r receipt; do
    pnpm exec convex run --deployment "${RESTORE_DEPLOYMENT:?}" "account:$operation" "$receipt" >/dev/null
  done < "${RECEIPT_DIR:?}/$stream.jsonl"
done
```

Convex excludes code, environment configuration and outstanding scheduled jobs from snapshots. Current provider documentation lists manual backup retention of seven days and two backups per Free/Starter deployment. Periodic managed backups require Pro. Downloaded snapshots need their own retention policy, secure deletion and access controls. Provider bandwidth and storage quotas still apply. [Convex backup and restore](https://docs.convex.dev/database/backup-restore)
