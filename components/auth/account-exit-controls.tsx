"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useConvex, useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useOwnerProfile } from "./private-session";
import { LogoutChoices } from "@/components/original/public/LogoutChoices";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useJournal } from "@/hooks/journal/context";
import {
  type DeviceCleanupResult,
  DeviceCleanupUnavailable,
} from "@/lib/journal/storage";

type Action = "logout" | "delete";
type CleanupConfirmation = { action: Action; ownerId: Id<"users"> };

export function AccountExitControls({
  busy,
  run,
  compact,
}: {
  busy: boolean;
  compact?: { onHome: () => void; error: string };
  run(work: () => Promise<void>, failure: string): Promise<void>;
}) {
  const journal = useJournal();
  const { signOut } = useAuthActions();
  const client = useConvex();
  const remove = useMutation(api.account.remove);
  const owner = useOwnerProfile();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [uncleared, setUncleared] = useState<CleanupConfirmation | null>(null);
  const notice = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (uncleared) notice.current?.focus();
  }, [uncleared]);
  const unfinished = journal.drafts.length > 0 || journal.pendingCount > 0;

  async function finish(action: Action, permit?: CleanupConfirmation) {
    if (
      !owner ||
      !navigator.onLine ||
      (action === "delete" && confirmation !== "DELETE")
    ) {
      throw new Error("Confirm this action while signed in and online.");
    }
    const expectedOwnerId = owner.id;
    if (
      permit &&
      (permit !== uncleared ||
        permit.action !== action ||
        permit.ownerId !== expectedOwnerId)
    ) {
      throw new Error("Confirm again for this account.");
    }
    setUncleared(null);
    const current = await client.query(api.users.me, {});
    if (current?.id !== expectedOwnerId)
      throw new Error("The signed-in account changed.");
    let cleanup: DeviceCleanupResult;
    try {
      cleanup = await journal.prepareLogout(
        action === "delete" || discard,
        Boolean(permit),
      );
    } catch (failure) {
      if (failure instanceof DeviceCleanupUnavailable) {
        setUncleared({ action, ownerId: expectedOwnerId });
        return;
      }
      throw failure;
    }
    if (action === "delete") {
      await remove({ confirmation: "DELETE", expectedOwnerId });
    } else if ((await client.query(api.users.me, {}))?.id !== expectedOwnerId) {
      throw new Error("The signed-in account changed.");
    }
    const destination = cleanup === "uncleared" ? "/device-cleanup" : "/";
    if (action === "delete") {
      try {
        await signOut();
      } finally {
        window.location.replace(destination);
      }
    } else {
      await signOut();
      window.location.replace(destination);
    }
  }

  function invoke(action: Action, permit?: CleanupConfirmation) {
    return run(
      () => finish(action, permit),
      action === "delete"
        ? "Deletion couldn’t be confirmed. Reconnect and check your account before trying again."
        : "Sign-out couldn’t finish. Reconnect and save drafts in every open Millio tab.",
    );
  }

  const cleanupNotice = uncleared && (
    <section aria-labelledby="uncleared-heading" className="settings-cleanup">
      <h2 id="uncleared-heading" tabIndex={-1} ref={notice}>
        This browser couldn’t clear its copy.
      </h2>
      <p>
        Continuing may leave private entries on this device and discard unsaved
        drafts in open tabs. To remove any remaining copies, clear Millio’s site
        data in your browser settings.
      </p>
      <div className="settings-actions">
        <button
          type="button"
          className="account-danger"
          disabled={busy}
          onClick={() => invoke(uncleared.action, uncleared)}
        >
          {uncleared.action === "delete"
            ? "Delete online account anyway"
            : "Sign out anyway"}
        </button>
        <button
          type="button"
          className="account-text-button"
          disabled={busy}
          onClick={() => setUncleared(null)}
        >
          Keep my session
        </button>
      </div>
    </section>
  );
  if (compact)
    return (
      <LogoutChoices
        name={owner?.displayName}
        onHome={compact.onHome}
        onLogout={() => {
          if (busy || journal.loading || uncleared) return;
          if (unfinished) router.push("/account#logout");
          else invoke("logout");
        }}
      >
        {compact.error && (
          <p role="alert">
            {compact.error} <a href="/account#logout">Open account settings</a>
          </p>
        )}
        {cleanupNotice}
      </LogoutChoices>
    );

  return (
    <>
      <section id="logout">
        <h2>Sign out</h2>
        <p>
          Signing out clears this account’s offline journal from this browser.
        </p>
        {unfinished && (
          <label className="settings-check">
            <input
              type="checkbox"
              checked={discard}
              onChange={(event) => {
                setDiscard(event.currentTarget.checked);
                setUncleared(null);
              }}
            />
            Discard unfinished drafts and pending changes on this device
          </label>
        )}
        <button
          type="button"
          className="account-secondary"
          disabled={
            busy || journal.loading || !owner || (unfinished && !discard)
          }
          onClick={() => invoke("logout")}
        >
          Sign out
        </button>
      </section>
      <section>
        <h2>Delete account</h2>
        <p>
          Delete your journal entries and account. Download a copy first if you
          want to keep them.
        </p>
        {confirmDelete ? (
          <form
            className="account-form"
            onSubmit={(event) => {
              event.preventDefault();
              invoke("delete");
            }}
          >
            <label>
              Type DELETE to permanently delete this account and its unsent
              drafts
              <input
                value={confirmation}
                onChange={(event) => {
                  setConfirmation(event.currentTarget.value);
                  setUncleared(null);
                }}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <div className="settings-actions">
              <button
                type="submit"
                className="account-danger"
                disabled={busy || !owner || confirmation !== "DELETE"}
              >
                Permanently delete account
              </button>
              <button
                type="button"
                className="account-text-button"
                disabled={busy}
                onClick={() => {
                  setConfirmDelete(false);
                  setConfirmation("");
                  setUncleared(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="account-text-button"
            disabled={busy || journal.loading || !owner}
            onClick={() => {
              setUncleared(null);
              setConfirmDelete(true);
            }}
          >
            Delete my account…
          </button>
        )}
      </section>
      {cleanupNotice}
    </>
  );
}
