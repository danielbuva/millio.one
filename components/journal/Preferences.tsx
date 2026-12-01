import { useEffect, useState } from "react";
import Link from "next/link";
import type { Journal } from "@/hooks/journal/provider";
import { Glyph } from "./Illustration";

export type Appearance = "system" | "light" | "dark";
export function useAppearance() {
  const [appearance, setAppearance] = useState<Appearance>("system");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("millio.appearance");
      if (saved === "light" || saved === "dark") setAppearance(saved);
    } catch {
      /* Browser preferences remain available in this tab. */
    }
  }, []);
  useEffect(() => {
    if (appearance === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = appearance;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [appearance]);
  function change(value: Appearance) {
    setAppearance(value);
    try {
      localStorage.setItem("millio.appearance", value);
    } catch {
      /* Theme remains active for this session. */
    }
  }
  return { appearance, change };
}
export function Preferences({
  journal,
  appearance,
  change,
}: {
  journal: Journal;
  appearance: Appearance;
  change: (value: Appearance) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function switchStorage() {
    setBusy(true);
    setError("");
    try {
      await journal.setDurable(!journal.durable);
    } catch {
      setError(
        "Your storage preference could not be changed. Check available device space and finish any pending entries.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    try {
      const entries = await journal.exportEntries();
      const url = URL.createObjectURL(
        new Blob(
          [JSON.stringify({ format: "millio-one-demo", entries }, null, 2)],
          { type: "application/json" },
        ),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "millio-demo.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("The export could not be prepared. Please try again.");
    }
  }
  return (
    <>
      <header className="j-heading">
        <p className="j-kicker">Your journal</p>
        <h1 tabIndex={-1}>Preferences.</h1>
      </header>
      <div className="j-pref">
        <h2>Appearance</h2>
        <fieldset className="j-appearance">
          <legend className="j-sr">Journal appearance</legend>
          {(["system", "light", "dark"] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="appearance"
                checked={appearance === value}
                onChange={() => change(value)}
              />
              {value === "system"
                ? "Follow device"
                : value === "light"
                  ? "Light"
                  : "Dark"}
            </label>
          ))}
        </fieldset>
      </div>
      {journal.mode === "demo" ? (
        <div className="j-pref">
          <h2>Demo journal</h2>
          <p>
            These sample entries and your changes stay in this tab’s session. A
            fresh tab opens a fresh journal.
          </p>
          <button type="button" className="j-secondary" onClick={download}>
            <Glyph name="download" size={16} />
            Export demo as JSON
          </button>
        </div>
      ) : (
        <>
          <div className="j-pref">
            <h2>Offline storage</h2>
            <p>
              On a trusted device, keep drafts, pending writes, and recent
              entries in this browser. Anyone with access to this browser
              profile could read these copies. Signing out removes them.
            </p>
            <button
              type="button"
              className="j-secondary"
              disabled={busy}
              onClick={switchStorage}
            >
              {journal.durable
                ? "Turn off offline storage"
                : "Enable offline storage"}
            </button>
          </div>
          <div className="j-pref">
            <h2>Account and data</h2>
            <Link href="/account" className="j-secondary">
              Manage account and exports <Glyph name="arrow" size={16} />
            </Link>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="j-error">
          {error}
        </p>
      )}
    </>
  );
}
