import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { RegisterWorker } from "@/components/auth/register-worker";
import "@/styles/base.css";

const serif = localFont({
  src: [
    { path: "../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  display: "swap",
  adjustFontFallback: "Times New Roman",
  variable: "--millio-serif",
});
const sans = localFont({
  src: "../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--millio-sans",
});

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
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}<RegisterWorker /></body>
    </html>
  );
}
