import Link from "next/link";
import { caseStudyUrl, hasPrivateAccounts } from "@/lib/release";
import { Wordmark } from "./brand";

export function PublicHeader() {
  return (
    <header className="public-header">
      <a className="skip-to" href="#content">Skip to content</a>
      <Link href="/" className="home-mark" aria-label="Millio One home"><Wordmark /></Link>
      <nav aria-label="Main navigation">
        <Link className="practice-nav" href="/#practices">Practices</Link>
        <Link prefetch={false} href="/privacy">Privacy</Link>
        {hasPrivateAccounts
          ? <Link href="/sign-in" prefetch={false} className="sign-in-link">Sign in</Link>
          : <a href={caseStudyUrl} className="sign-in-link">Case study</a>}
      </nav>
    </header>
  );
}
