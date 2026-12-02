"use client";

import type { ReactNode } from "react";
import { PageWrapper } from "@/components/original/Layout";
import YesNo from "@/components/original/icons/YesNo";
import "@/styles/original/public.css";

type Action = () => void;
export function LogoutChoices({
  name,
  onLogout,
  onHome,
  children,
}: {
  name?: string;
  onLogout: Action;
  onHome: Action;
  children?: ReactNode;
}) {
  return (
    <PageWrapper onPageLeft={onHome} onPageRight={onHome}>
      <h1 className="confirm-logout-title">
        {name ? `signed in as ${name}.` : "signed in."}
      </h1>
      <div className="center">
        <YesNo no="logout" onNo={onLogout} yes="go home" onYes={onHome} />
      </div>
      {children}
    </PageWrapper>
  );
}
