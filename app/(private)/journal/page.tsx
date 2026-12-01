import { JournalWorkspace } from "@/components/journal/JournalWorkspace";

export const metadata = {
  title: "Your journal",
  robots: { index: false, follow: false },
};

export default function JournalPage() {
  return <JournalWorkspace />;
}
