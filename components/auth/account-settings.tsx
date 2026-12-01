"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { useJournal } from "@/hooks/journal/context";

export function AccountSettings() {
  const journal = useJournal();
  const { signOut } = useAuthActions();
  const remove = useMutation(api.account.remove);
  const owner = useQuery(api.users.me);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [storageChoice, setStorageChoice] = useState<boolean | null>(null);
  const [discard, setDiscard] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const unfinished = journal.drafts.length > 0 || journal.pendingCount > 0;

  async function run(work: () => Promise<void>, failure: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const entries = await journal.exportEntries();
    const exportedAt = new Date().toISOString();
    const file = new Blob(
      [
        JSON.stringify(
          { format: "millio-one", version: 1, exportedAt, entries },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `millio-journal-${exportedAt.slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(
      `Downloaded ${entries.length === 1 ? "1 journal entry" : `${entries.length} journal entries`}.`,
    );
  }

  async function endSession() {
    if (!navigator.onLine) throw new Error("Reconnect to sign out.");
    await journal.prepareLogout(discard);
    await signOut();
    window.location.replace("/");
  }

  async function deleteAccount() {
    if (!owner || confirmation !== "DELETE" || !navigator.onLine)
      throw new Error("Confirm deletion when online.");
    // A confirmed deletion also covers local drafts. Clean this browser before
    // the server invalidates the session, which unmounts this private provider.
    await journal.prepareLogout(true);
    await remove({ confirmation: "DELETE", expectedOwnerId: owner.id });
    try {
      await signOut();
    } finally {
      window.location.replace("/");
    }
  }

  return (
    <div className="settings-list">
      <section>
        <h2>On this device</h2>
        <p>
          Save drafts, pending changes, and up to 24 recent entries in this
          browser. Choose this only on a personal device. Anyone with access to
          your browser profile may be able to read them.
        </p>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={journal.durable}
            disabled={busy || journal.loading}
            onChange={(event) => {
              const enabled = event.currentTarget.checked;
              setStorageChoice(enabled);
              run(async () => {
                try {
                  await journal.setDurable(enabled);
                } finally {
                  setStorageChoice(null);
                }
              }, "Device storage couldn’t be changed. Finish or discard pending work and check your browser’s storage settings.");
            }}
          />
          Keep an offline copy
        </label>
        {storageChoice !== null && (
          <p role="status">Updating device storage…</p>
        )}
      </section>
      <section>
        <h2>Take your journal with you</h2>
        <p>
          Download your saved entries, original dates, mood ratings, and
          reflection prompts in a JSON file. The download contains your private
          writing.
        </p>
        <button
          type="button"
          className="account-secondary"
          disabled={busy || journal.loading || unfinished}
          onClick={() =>
            run(
              download,
              "The export didn’t finish. Reconnect, sync your changes, and try again.",
            )
          }
        >
          Download journal
        </button>
        {unfinished && (
          <p>Finish your drafts and sync changes before exporting.</p>
        )}
      </section>
      <section>
        <h2>Sign out</h2>
        <p>
          Signing out clears this account’s offline journal from this browser.
        </p>
        {unfinished && (
          <label className="settings-check">
            <input
              type="checkbox"
              checked={discard}
              onChange={(e) => setDiscard(e.currentTarget.checked)}
            />
            Discard unfinished drafts and pending changes on this device
          </label>
        )}
        <button
          type="button"
          className="account-secondary"
          disabled={busy || journal.loading || (unfinished && !discard)}
          onClick={() =>
            run(
              endSession,
              "Sign-out couldn’t finish. Reconnect and save drafts in every open Millio tab. If browser storage is unavailable, clear Millio’s site data in browser settings to remove this session and its local drafts.",
            )
          }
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
              run(
                deleteAccount,
                "Deletion couldn’t be confirmed. Reconnect and check your account before trying again.",
              );
            }}
          >
            <label>
              Type DELETE to permanently delete this account and its unsent
              drafts
              <input
                value={confirmation}
                onChange={(event) => setConfirmation(event.currentTarget.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <div className="settings-actions">
              <button
                type="submit"
                className="account-danger"
                disabled={busy || confirmation !== "DELETE"}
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
            disabled={busy || journal.loading}
            onClick={() => setConfirmDelete(true)}
          >
            Delete my account…
          </button>
        )}
      </section>
      {error && (
        <p role="alert" className="settings-notice account-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="settings-notice">
          {message}
        </p>
      )}
    </div>
  );
}
