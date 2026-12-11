import { PrepareDemo } from "@/components/auth/prepare-demo";
import { JournalBook } from "@/components/original/JournalBook";
import { DemoJournalProvider } from "@/hooks/journal/demo";
import "@/styles/auth.css";

export const metadata = {
  title: "Demo journal",
  description:
    "Try Millio One with a journal of sample reflections. No account needed.",
};

export default function DemoPage() {
  return (
    <DemoJournalProvider>
      <PrepareDemo />
      <JournalBook />
    </DemoJournalProvider>
  );
}
