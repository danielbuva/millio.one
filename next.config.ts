import type { NextConfig } from "next";

const privateHeaders = [{ key: "Cache-Control", value: "private, no-store, max-age=0" }];

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      ...["/journal/:path*", "/account/:path*", "/sign-in/:path*", "/auth/:path*", "/api/auth/:path*", "/validate-email/:path*", "/reset-password/:path*"]
        .map((source) => ({ source, headers: privateHeaders })),
      // Reuse these exact public recordings on repeat visits, even before
      // the offline worker has taken control. Their URLs are not hashed.
      ...["/original/Clouds.mp4", "/original/Sparkles.mp4", "/ambient/:track(rain|ocean|forest|fireplace).mp3"]
        .map((source) => ({
          source,
          headers: [{ key: "Cache-Control", value: "public, max-age=3600, must-revalidate" }],
        })),
      {
        source: "/pwa/sw.js",
        headers: [
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Cache-Control", value: "no-cache" },
        ],
      },
    ];
  },
};

export default config;
