"use client";

import { useState } from "react";
import { useJournal } from "@/hooks/journal/context";
import { AccountExitControls } from "./account-exit-controls";

export function AccountSettings() {
  const journal = useJournal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [storageChoice, setStorageChoice] = useState<boolean | null>(null);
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
    const { bookmarks, letters } = await journal.exportKeepsakes();
    const exportedAt = new Date().toISOString();
    const file = new Blob(
      [
        JSON.stringify(
          {
            format: "millio-one",
            version: 1,
            exportedAt,
            entries,
            bookmarks,
            letters,
          },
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
          Download your saved entries, bookmarks, and opened letters in a
          private JSON file. Sealed letters include their dates only.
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
      <AccountExitControls busy={busy} run={run} />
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
