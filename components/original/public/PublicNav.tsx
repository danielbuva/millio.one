"use client";

import Link from "next/link";
import { NavBar } from "@/components/original/Layout";

export function PublicNav({ signup }: { signup: boolean }) {
  return (
    <NavBar
      left={
        <Link
          className="auth-link"
          href={signup ? "/about?from=signup" : "/about?from=login"}
        >
          about
        </Link>
      }
      middle={
        <Link href="/demo" className="demo-button" prefetch={false}>
          demo user
        </Link>
      }
      right={
        <Link className="auth-link" href={signup ? "/sign-in" : "/sign-up"}>
          {signup ? "log in" : "sign up"}
        </Link>
      }
    />
  );
}
