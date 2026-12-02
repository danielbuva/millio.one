import { JournalBook } from "@/components/original/JournalBook";

export const metadata = {
  title: "Your journal",
  robots: { index: false, follow: false },
};

export default function JournalPage() {
  return <JournalBook />;
}
