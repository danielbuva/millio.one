import Head from "next/head";
import { JournalBook } from "@/components/original/JournalBook";
import { DemoJournalProvider } from "@/hooks/journal/demo";

// The public demo reads only tab-local state. It can hydrate without the
// App Router's server component runtime and still render the same journal.
export default function DemoPage() {
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Demo journal · Millio One</title>
        <meta
          name="description"
          content="Try Millio One with a journal of sample reflections. No account needed."
        />
        <meta name="theme-color" content="#000000" />
        <meta name="application-name" content="Millio One" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Millio One" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <link rel="icon" href="/original/android-chrome-192x192.png" />
        <link rel="apple-touch-icon" href="/original/apple-touch-icon.png" />
      </Head>
      <DemoJournalProvider>
        <JournalBook />
      </DemoJournalProvider>
    </>
  );
}
