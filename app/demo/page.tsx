import { PrepareDemo } from "@/components/auth/prepare-demo";
import { JournalWorkspace } from "@/components/journal/JournalWorkspace";
import { DemoJournalProvider } from "@/hooks/journal/provider";

export const metadata = {
  title: "Demo journal",
  description:
    "Try Millio One with a journal of sample reflections. No account needed.",
};

export default function DemoPage() {
  return (
    <DemoJournalProvider>
      <PrepareDemo />
      <JournalWorkspace />
    </DemoJournalProvider>
  );
}
