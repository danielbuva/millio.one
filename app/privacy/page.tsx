import type { Metadata } from "next";
import Link from "next/link";
import { hasPrivateAccounts } from "@/lib/release";
import { AccountShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "Privacy & your data" };

export default function PrivacyPage() {
  return (
    <AccountShell title="privacy.">
      <p>
        Your signed-in journal belongs to your account. Millio checks who you
        are on the server before it reads, searches, or changes an entry. The
        sample journal lives separately in your browser.
      </p>
      <h2>Where your words go</h2>
      <p>
        On installations with private accounts, Millio stores entries with
        Convex and serves the application through its web host. Journal text
        stays out of analytics, session recordings, and application log
        messages. Millio sends no entries to AI services or advertisers.
      </p>
      <p>
        Entries are readable by the service so it can synchronize and search
        them. Hosting providers and authorized operators with database access
        can technically read stored entries. Millio does not provide end-to-end
        encryption.
      </p>
      <h2>On this device</h2>
      <p>
        Offline storage keeps a local copy of drafts and pending changes when
        you enable it. Anyone with access to the same unlocked browser profile
        may be able to read those copies. Use a private device and allow pending
        edits to sync before signing out.
      </p>
      <h2>Taking your journal with you</h2>
      <p>
        Visit account settings to export your journal or request permanent
        account deletion. Downloads stay wherever you save them. Backup
        retention and restoration depend on the hosting environment.
      </p>
      {hasPrivateAccounts ? (
        <Link className="text-link" href="/account" prefetch={false}>
          Open account settings
        </Link>
      ) : (
        <Link className="text-link" href="/demo" prefetch={false}>
          Open the sample journal
        </Link>
      )}
    </AccountShell>
  );
}
