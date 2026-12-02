import type { MetadataRoute } from "next";

import { hasPrivateAccounts } from "@/lib/release";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: hasPrivateAccounts
      ? "Millio One — Personal Journal"
      : "Millio One — Demo Journal",
    short_name: "Millio One",
    description:
      "A quiet place for moods, reflections, and a moment to breathe.",
    lang: "en",
    start_url: hasPrivateAccounts ? "/journal" : "/demo",
    scope: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      {
        src: "/original/android-chrome-192x192.png",
        type: "image/png",
        sizes: "192x192",
        purpose: "any",
      },
      {
        src: "/original/android-chrome-512x512.png",
        type: "image/png",
        sizes: "512x512",
        purpose: "any",
      },
    ],
  };
}
