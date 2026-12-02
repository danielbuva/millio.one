# Operating Millio One

## Environments

| Environment | Frontend | Data and authentication |
| --- | --- | --- |
| Public demonstration | A dedicated Vercel Hobby project, with no Convex variables | Synthetic journal in the current browser tab. The sign-in screen explains availability. |
| Local rehearsal | Next on `http://127.0.0.1:4317` | Anonymous local Convex accessed over loopback, persistent local database, internal test mailbox restricted to `@example.invalid` |
| Private development | Separate development project or personal Convex deployment | Development email sender and test identities |
| Private production | Dedicated Vercel project and verified domain | Production Convex deployment, restricted production deploy key and verified email sender |

The local demo runs on Node 24 with `pnpm install --frozen-lockfile` and `pnpm dev`. For authenticated development, start `pnpm backend:local` in a clean checkout. It initializes a local deployment, writes the CLI's ignored `.env.local`, and applies the synthetic mail settings. In a second terminal run `pnpm dev --hostname 127.0.0.1 --port 4317`. Leave the backend process running. The private browser rehearsal obtains its synthetic link from the internal loopback mailbox. Real email delivery is disabled in this configuration.

Use a private development machine and firewall. The native Convex executable can listen on all network interfaces even when the client uses loopback. For a manual check, enter `reader@example.invalid` in the local sign-in form. In the same checkout, run `pnpm exec convex run localMail:latest '{"recipient":"reader@example.invalid"}'` and open the returned link in the browser that requested it. The helper requires the local operator credentials. Keep the temporary sign-in link out of screenshots and issue reports.

The first local start downloads a platform-specific Convex backend. The checkout's `.convex/` contains a database and local administrator credentials. Keep it off shared volumes and out of source control. Use a different checkout for cloud work.

## Update the public demo

The restoration sample is [millio-one-restored-review.vercel.app/demo](https://millio-one-restored-review.vercel.app/demo). The Vercel project is `millio-one-restored-review` on the owner's Hobby team. Publish the verified Git revision from a clean source directory. Set `DEMO_TEAM` to the owning Hobby team slug and leave this project's Convex and email environment variable lists empty.

```sh
release_dir=$(mktemp -d)
git archive HEAD | tar -x -C "$release_dir"
cd "$release_dir"
vercel link --project millio-one-restored-review --scope "$DEMO_TEAM" --yes
vercel deploy --prod --scope "$DEMO_TEAM" --build-env NEXT_TELEMETRY_DISABLED=1 --yes
```

Here `--prod` promotes only the dedicated demo project's alias. Verify the alias with a signed-out browser, create a synthetic reflection and reload offline after the demo warms its cache. The manifest's start URL must be `/demo`, and `/journal` must redirect to the installation's sign-in availability page. Remove the temporary source directory and Vercel's generated local credentials after verification.

## Deploy a private environment

1. Establish the owner of the domain, available quota on the intended Convex Free team, Vercel Hobby eligibility, and the sender domain. Verify DNS control before changing records. On Vercel, keep preview and production environment variable scopes separate.
2. Create a fresh Free Convex project and select the development or production deployment explicitly. In its environment settings, configure `SITE_URL` to the exact HTTPS frontend origin, `SENDER_EMAIL` to the verified sender address, and `RESEND_API_KEY` to a restricted sending key. Leave `MILLIO_TEST_MAILBOX` unset. No journal text is sent in authentication emails. Validate delivery from the sender's actual domain.
3. Generate a deploy key only for the intended target. On the private Vercel project, set server-only `CONVEX_DEPLOY_KEY`. Select the Next.js preset, Node 24 and the repository root. Use `pnpm install --frozen-lockfile` as the install command. Set the build command to `pnpm exec convex deploy --cmd 'pnpm build' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL`. The public demo uses plain `pnpm build` with no deploy key. Avoid using one production key in every preview.
4. Test the new origin before promotion. Create two synthetic accounts, receive a link by email, verify that it opens only with the originating browser challenge, save a reflection, edit it from another session, export the result, and delete the test accounts. Check cache headers and the service worker allowlist. Verify the domain, TLS and callback origin together after assigning DNS.
5. For a legacy cutover, rehearse the verified-owner mapping and reconcile the complete snapshot before enabling writers. Keep a timestamped original backup with credentials separate. Preserve the prior application and database until the owner approves retirement.

Published provider deployment instructions are maintained by Convex and Vercel. [Convex with Vercel](https://docs.convex.dev/production/hosting/vercel) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)

## Capacity and cost

The public demo uses Vercel build minutes, HTML, local fonts, original media, and JavaScript delivery. Sample entries and edits consume zero Convex reads or writes. A private session subscribes to paginated history and owner-scoped mood totals. Journal mutations write an entry and a compact idempotency receipt in one transaction. Receipts grow with successful operations until the account is purged. Keep an eye on the search index as well as document storage.

Convex's published Free allowances on December 1, 2026 included 1,000,000 function calls per month, 0.5 GB of database storage, 1 GB of database I/O per month, and 0.5 GB of search storage. These are shared team allowances. The usage page is the authority on remaining headroom across projects. Read and restore operations also consume resources. Vercel Hobby is for eligible personal, noncommercial use and has usage limits. Resend's free transactional allowance was 100 emails per UTC day and 3,000 per month. Review each account before launch. An exceeded quota can interrupt writes or email delivery. Preserve pending edits and let users retry after service recovers. [Convex limits](https://docs.convex.dev/production/state/limits) · [Vercel Hobby limits](https://vercel.com/docs/plans/hobby) · [Resend quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits)

## Back up and restore

A user's JSON download is portable journal content. Operator recovery also requires the auth-component records, application revision, environment configuration, and an inventory of pending deletions. Keep encrypted operator backups outside the repository. Restrict access to people authorized to read raw journals.

1. Take a named backup of the deployment before a migration or cutover. For a manual copy, use `pnpm exec convex export --deployment <source> --path <restricted-directory>/snapshot.zip`. Treat the archive, including auth state, as sensitive. Record its SHA-256, UTC time, deployment, application Git revision, and retention deadline separately from the archive. Store secrets in the deployment's secret manager.
2. Provision an **empty isolated restore target** and deploy the same application revision and Auth component versions. Configure its own hostname and development sender, with outgoing production email disabled. Verify that identifiers name the correct targets. Import with `pnpm exec convex import --deployment <empty-target> <restricted-directory>/snapshot.zip`. If a table already contains data, stop and choose an empty target. Replacing populated tables is an operator decision.
3. Reconcile counts by owner and kind and compare a source/target content digest in a restricted offline process. Test login and owner isolation with approved synthetic canaries, read one entry of each kind, perform a versioned edit, then export it. Inspect any users marked for deletion and resume their internal purge. Verify the final active account set before routing traffic.
4. A snapshot predating an erasure may contain deleted accounts or entries. Restore to quarantine first. Reapply erasures since the snapshot from an access-restricted deletion record before allowing access. Expire retained archives under the chosen policy. Establish retention, deletion tracking and a recovery-point target with the service owner before accepting real journals.

Convex snapshots omit pending scheduled functions, application code, and environment variables. Free deployments have limited stored backups. An untested snapshot is insufficient evidence of recoverability. [Convex backup and restore](https://docs.convex.dev/database/backup-restore)

The two-deployment synthetic [restore drill](restore-drill.md) includes verified owner recovery and replay of entry and account erasures.

## Rollback

Reassign the frontend to its previous verified Vercel deployment when the backend schema remains compatible. For a backend regression, redeploy the last compatible Git revision and keep new data in place. For incompatible schema or data changes, pause writes, export the affected target, restore into a new deployment and reconcile post-cutover changes there before switching traffic. A simple DNS reversal after new writes would strand those entries. Keep the original PostgreSQL source untouched.

## Verification

Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm audit --prod --audit-level=high`, and `pnpm build`. Install browsers with `pnpm exec playwright install chromium webkit`, then run `pnpm test:e2e`. Use Python 3 for the legacy transformation suite invoked by Vitest. With the local backend running, build again with the generated frontend URL and run `MILLIO_PRIVATE_E2E=1 pnpm exec playwright test tests/e2e/private.spec.ts tests/e2e/onboarding.spec.ts --project=desktop`. The private suite creates and deletes only synthetic accounts.

Performance numbers, screenshot instructions and browser-specific caveats are recorded alongside the [measurement evidence](evidence/README.md).
