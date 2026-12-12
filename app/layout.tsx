import type { Metadata, Viewport } from "next";
import { initialTheme } from "@/styles/initial-theme";
import { sans } from "@/styles/sans";
import type { ReactNode } from "react";

import { RegisterWorker } from "@/components/auth/register-worker";
import { Layout } from "@/components/original/Layout";
import "@/styles/original/millio.css";
import "@/styles/original/responsive.css";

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
