import { AccountShell } from "@/components/auth/auth-shell";
import { AuthSurface } from "@/components/auth/auth-surface";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AccountShell title="Your journal awaits.">
      <AuthSurface
        fallback={
          <div
            className="account-form-skeleton"
            role="status"
            aria-label="Loading sign-in form"
          />
        }
      >
        <SignInForm />
      </AuthSurface>
    </AccountShell>
  );
}
