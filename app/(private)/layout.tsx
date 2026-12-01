import type { ReactNode } from "react";
import { AuthSurface } from "@/components/auth/auth-surface";
import { PrivateSession } from "@/components/auth/private-session";

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return (
    <AuthSurface
      fallback={
        <p className="session-wait" role="status">
          Opening your journal…
        </p>
      }
    >
      <PrivateSession>{children}</PrivateSession>
    </AuthSurface>
  );
}
