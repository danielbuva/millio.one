import { AccountSettings } from "@/components/auth/account-settings";
import { AccountShell } from "@/components/auth/auth-shell";

export const metadata = {
  title: "Account and privacy",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <AccountShell title="Account & privacy." account>
      <AccountSettings />
    </AccountShell>
  );
}
