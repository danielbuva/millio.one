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
