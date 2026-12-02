"use client";

import { useSendEmailMagicLink } from "@convex-dev/auth/methods/email-magic-link/react";
import { EmailPage } from "@/components/original/public/EmailPage";
import { api } from "@/convex/_generated/api";
import { authMessage } from "@/lib/auth/messages";

export function SignInForm({ signup }: { signup: boolean }) {
  const { sendMagicLink, pending } = useSendEmailMagicLink(api.auth);
  return (
    <EmailPage
      signup={signup}
      pending={pending}
      send={async (email) => {
        const result = await sendMagicLink({ email });
        return result.success ? undefined : authMessage(result.userError);
      }}
    />
  );
}
