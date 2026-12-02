import { Welcome } from "@/components/original/public/Welcome";
export const metadata = {
  title: "Welcome",
  robots: { index: false, follow: false },
};
export default function WelcomePage() {
  return <Welcome />;
}
