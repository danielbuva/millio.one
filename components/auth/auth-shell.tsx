"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { PageWrapper } from "@/components/original/Layout";
import "@/styles/auth.css";

export function AccountShell({
  title,
  children,
  account = false,
}: {
  title: string;
  children: ReactNode;
  account?: boolean;
}) {
  const router = useRouter();
  const href = account ? "/journal#you" : "/";
  return (
    <PageWrapper
      onPageLeft={() => {
        const from = new URLSearchParams(location.search).get("from");
        router.push(
          !account && from === "account"
            ? "/account"
            : !account && from === "demo"
              ? "/demo#preferences"
              : href,
        );
      }}
      hideRight
      leftLabel={account ? "Back to journal" : "Back to Millio"}
    >
      <main className="account-main" id="content">
        <h1>{title}</h1>
        <div className="divider" />
        {children}
        {account && (
          <Link href="/journal#you" className="auth-link">
            Back to journal
          </Link>
        )}
      </main>
    </PageWrapper>
  );
}
