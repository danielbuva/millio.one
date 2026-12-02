"use client";

import { useRouter } from "next/navigation";

export function useReturnToJournal() {
  const router = useRouter();
  return () => {
    const from = new URLSearchParams(location.search).get("from");
    const destinations: Record<string, string> = {
      demo: "/demo#you",
      journal: "/journal#you",
      signup: "/sign-up",
      login: "/sign-in",
    };
    if (from && Object.hasOwn(destinations, from))
      router.push(destinations[from]);
    else if (
      history.length > 1 &&
      document.referrer.startsWith(`${location.origin}/`)
    )
      router.back();
    else router.replace("/");
  };
}
