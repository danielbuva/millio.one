"use client";

import { PageWrapper } from "@/components/original/Layout";

export default function PageError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <PageWrapper hideLeft hideRight>
      <h1>this page couldn’t open.</h1>
      <p>check your connection and try again.</p>
      <button type="button" onClick={retry}>
        try again
      </button>
      <p>
        <a href="/" className="auth-link">
          go back
        </a>
      </p>
    </PageWrapper>
  );
}
