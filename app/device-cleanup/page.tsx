import Link from "next/link";
import { AccountShell } from "@/components/auth/auth-shell";

export const metadata = {
  title: "Clear local journal data",
  robots: { index: false, follow: false },
};

export default function DeviceCleanupPage() {
  return (
    <AccountShell title="Finish clearing this device.">
      <p>
        Before signing in again, open your browser’s privacy settings, find
        Millio’s stored site data, and clear it. Private entries may still be on
        this device. Pending edits could sync when you reopen the same account.
      </p>
      <p>
        Clearing site data affects drafts and offline entries for every Millio
        account on this browser profile.
      </p>
      <Link href="/" className="account-secondary">
        Return home
      </Link>
    </AccountShell>
  );
}
