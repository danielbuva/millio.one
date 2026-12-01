"use client";

import { Wordmark } from "@/components/brand";
import "@/styles/landing.css";

export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="public-page">
      <header className="public-header"><a href="/" className="home-mark" aria-label="Millio One home"><Wordmark /></a></header>
      <main className="info-page">
        <h1>This page couldn’t open.</h1>
        <p>Check your connection, then try opening the page again. Drafts saved on this device can be recovered under the same account.</p>
        <button type="button" className="filled-link" onClick={retry}>Try again</button>
      </main>
    </div>
  );
}
