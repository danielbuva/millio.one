import Link from "next/link";
import { AccountSettings } from "@/components/auth/account-settings";
import { AccountShell } from "@/components/auth/auth-shell";

export const metadata = {
  title: "Account and privacy",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <AccountShell title="Account & privacy." account>
      <p>
        <Link href="/privacy?from=account">How Millio handles your data</Link>
      </p>
      <AccountSettings />
    </AccountShell>
  );
}
