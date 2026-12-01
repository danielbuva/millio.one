import type { MetadataRoute } from "next";

import { hasPrivateAccounts } from "@/lib/release";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: hasPrivateAccounts ? "Millio One — Personal Journal" : "Millio One — Demo Journal",
    short_name: "Millio One",
    description:
      "A quiet place for moods, reflections, and a moment to breathe.",
    lang: "en",
    start_url: hasPrivateAccounts ? "/journal" : "/demo",
    scope: "/",
    display: "standalone",
    background_color: "#f7f5eb",
    theme_color: "#263e33",
    icons: [
      {
        src: "/pwa/icon-192.png",
        type: "image/png",
        sizes: "192x192",
        purpose: "any",
      },
      {
        src: "/pwa/icon-512.png",
        type: "image/png",
        sizes: "512x512",
        purpose: "any",
      },
      {
        src: "/pwa/icon-maskable.png",
        type: "image/png",
        sizes: "512x512",
        purpose: "maskable",
      },
    ],
  };
}
