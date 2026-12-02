import { PublicEntry } from "@/components/auth/public-entry";
export const metadata = { title: "Login" };
export default function SignInPage() {
  return <PublicEntry signup={false} />;
}
