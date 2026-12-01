import Image from "next/image";
import Link from "next/link";

import { hasPrivateAccounts } from "@/lib/release";
import { PracticeMark } from "@/components/practice-mark";
import { PublicHeader } from "@/components/public-header";
import "@/styles/landing.css";

const practices = [
  { kind: "daily", title: "Morning reflection", text: "Choose what you want to carry into the day." },
  { kind: "nightly", title: "Evening reflection", text: "Return to a moment worth remembering." },
  { kind: "mood", title: "Mood check-in", text: "Name how you feel, in as few words as you like." },
  { kind: "breathing", title: "Guided breathing", text: "Let a slow rhythm guide your next few breaths." },
] as const;

export default function Landing() {
  return (
    <div className="public-page">
      <PublicHeader />
      <main id="content">
        <section className="opening" aria-labelledby="welcome-title">
          <div className="opening-copy">
            <p className="print-label"><span aria-hidden="true" />A personal journal</p>
            <h1 id="welcome-title">A little room<br />for <em>reflection.</em></h1>
            <p className="introduction">Notice your mood, write a few lines, or pause for a breath. A quiet place to return to, morning and night.</p>
            <div className="opening-actions">
              <Link className="filled-link" prefetch={false} href="/demo">Explore the demo</Link>
              {hasPrivateAccounts
                ? <Link className="text-link" href="/journal" prefetch={false}>Open my journal</Link>
                : <a className="text-link" href="#practices">Browse practices</a>}
            </div>
            <p className="demo-qualifier">Try a sample journal. No account needed.</p>
          </div>
          <figure className="frontispiece">
            <Image
              src="/art/daybreak.webp" width={1440} height={960}
              alt="A woodcut of a red sun above a still river and forested hills."
              sizes="(max-width: 760px) 90vw, (max-width: 1420px) 47vw, 656px"
              preload
            />
            <figcaption><span className="caption-line" /><i>Daybreak, by the river</i><span aria-hidden="true" className="caption-sun">☼</span></figcaption>
          </figure>
        </section>
        <section id="practices" className="practices" aria-labelledby="practices-title">
          <div className="practice-intro">
            <p className="print-label">Inside the journal</p>
            <h2 id="practices-title">Find your practice.</h2>
            <p>Try a page from the sample journal.</p>
          </div>
          <ul className="practice-list">
            {practices.map(({ kind, title, text }) => (
              <li key={kind}>
                <Link prefetch={false} href={`/demo#${kind}`}>
                  <PracticeMark kind={kind} />
                  <span><strong>{title}</strong><small>{text}</small></span>
                  <span className="practice-open" aria-hidden="true">+</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="public-footer"><span>millio one.</span><Link prefetch={false} href="/privacy">Privacy &amp; your data</Link></footer>
    </div>
  );
}
