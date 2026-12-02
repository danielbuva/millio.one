import { EmailPage } from "@/components/original/public/EmailPage";
import { nextAuth } from "@/lib/auth/server";
import { AuthSurface } from "./auth-surface";
import { SignInForm } from "./sign-in-form";

export function PublicEntry({ signup }: { signup: boolean }) {
  if (!nextAuth) return <EmailPage signup={signup} />;
  return (
    <AuthSurface>
      <SignInForm signup={signup} />
    </AuthSurface>
  );
}
