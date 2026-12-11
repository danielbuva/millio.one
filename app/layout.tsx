import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { RegisterWorker } from "@/components/auth/register-worker";
import { Layout } from "@/components/original/Layout";
import "@/styles/original/millio.css";
import "@/styles/original/responsive.css";

const sans = localFont({
  src: "../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--millio-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://millio.one"),
  title: {
    default: "Millio One · A personal journal",
    template: "%s · Millio One",
  },
  description:
    "A quiet space to notice your mood, reflect on the day, and catch your breath.",
  applicationName: "Millio One",
  icons: {
    icon: "/original/android-chrome-192x192.png",
    apple: "/original/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Millio One",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#000000" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

// Run synchronously before the journal is parsed, even on a static demo load.
const initialTheme = `try {
  const { dataset } = document.documentElement;
  const theme = localStorage.getItem("theme");
  const color = localStorage.getItem("color");
  if (theme === "light" || theme === "dim") dataset.theme = theme;
  if (/^[0-6]$/.test(color)) dataset.color = color;
} catch {}`;

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={sans.variable} suppressHydrationWarning>
      <head>
        <script id="millio-theme">{initialTheme}</script>
      </head>
      <body>
        <Layout>{children}</Layout>
        <RegisterWorker />
      </body>
    </html>
  );
}
