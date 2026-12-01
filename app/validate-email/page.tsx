import { AccountShell } from "@/components/auth/auth-shell";
import { AuthSurface } from "@/components/auth/auth-surface";
import { EmailLinkForm } from "@/components/auth/email-link-form";

export const metadata = { title: "Verify email", referrer: "no-referrer" };

export default function ValidateEmailPage() {
  return (
    <AccountShell title="Confirm your email.">
      <AuthSurface>
        <EmailLinkForm />
      </AuthSurface>
    </AccountShell>
  );
}
