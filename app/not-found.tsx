import Link from "next/link";
import { PublicHeader } from "@/components/public-header";
import "@/styles/landing.css";

export default function NotFound() {
  return <div className="public-page"><PublicHeader /><main className="info-page" id="content"><h1>Page not found.</h1><p>This page may have moved. Your journal is still a click away.</p><Link href="/" className="text-link">Return to Millio One</Link></main></div>;
}
