# Release backlog

## Released in the isolated demo

The restored preview includes the original page-turn layout and sounds, guided morning and evening reflections, mood check-ins and the four-phase breathing session. These share the same screens with the authenticated application. Preview entries are synthetic and stay in the browser tab. Authenticated synchronization, storage recovery, cross-device conflict handling, export, deletion and restore have separate synthetic verification on a real local Convex backend.

## Local preview

The demo and private journal share free writing, a sitting timer and 30-day insights. The date on home opens write. On mood, the average score opens insights and the sit button opens the timer. Both write and sit offer optional nature recordings. Journey includes a calendar, search, bookmarks, memories, letters and an illustrated annual review. See [the preview guide](../README.md#run-it) and [performance notes](performance/techniques.md).

Before releasing signed-in changes, deploy the matching Convex functions and schema for bookmarks, letters and export revisions. The client needs the single-bookmark query and consistent export pagination. Check scheduled letter opening, concurrent edits during export and deletion with synthetic accounts on the intended deployment.

## Portfolio release

Review the public preview and share it with the browser comparison and passing GitHub checks. The existing local restore drill is the recovery evidence for this release. Separate staging, another hosted restore rehearsal and a legacy import are optional. Browser emulation covers mobile acceptance. Physical-device checks would extend that coverage.

## If real accounts are enabled

1. Confirm domain access and free-tier capacity. In the intended deployment, use a synthetic account to verify email delivery, recovery, hosted callbacks, privacy headers and journal sync before opening sign-ups.
2. Set backup retention and verify that a backup can be restored before accepting personal journals. Keep the erasure ledger separately so restored data honors later account and entry deletions.
3. Agree on the launch and rollback steps before switching DNS. If a legacy import is needed later, obtain approval for a read-only export and verify ownership and record counts privately.

Reminders, AI analysis, public sharing and streaks do not form part of the release. Usage of production accounts and real-user performance remain unmeasured.
