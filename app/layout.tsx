import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { RegisterWorker } from "@/components/auth/register-worker";
import "@/styles/base.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://millio.one"),
  title: { default: "Millio One · A personal journal", template: "%s · Millio One" },
  description: "A quiet space to notice your mood, reflect on the day, and catch your breath.",
  applicationName: "Millio One",
  icons: { icon: "/pwa/icon-192.png", apple: "/pwa/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Millio One", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5ed" },
    { media: "(prefers-color-scheme: dark)", color: "#19251f" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}<RegisterWorker /></body>
    </html>
  );
}
