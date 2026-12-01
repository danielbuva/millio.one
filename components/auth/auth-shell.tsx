import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand";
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
  return (
    <div className="account-shell">
      <header className="account-top">
        <Link href="/" aria-label="Millio One home">
          <Wordmark />
        </Link>
        <Link href={account ? "/journal" : "/demo"}>
          {account ? "Back to journal" : "Explore the demo"}{" "}
          <span aria-hidden="true">↗</span>
        </Link>
      </header>
      <main
        className={account ? "account-main account-settings" : "account-main"}
      >
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}
