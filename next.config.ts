import { existsSync } from "node:fs";
import type { NextConfig } from "next";

export interface SecurityHeaderEntry {
  key: string;
  value: string;
}

/**
 * Builds the hardened HTTP response headers for Kuro routes.
 * Omits `'unsafe-eval'` in production while allowing `blob:` media/connect/worker/image
 * sources needed for procedural Three.js WebGL and client-side WAV audio compilation/downloads.
 */
export function buildSecurityHeaders(
  isProd = process.env.NODE_ENV === "production",
  isHostedHttps = process.env.VERCEL === "1",
): SecurityHeaderEntry[] {
  const scriptSrc = isProd
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";

  const cspDirectives = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' blob:",
    "connect-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (isProd && isHostedHttps) {
    cspDirectives.push("upgrade-insecure-requests");
  }

  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    },
    {
      key: "Content-Security-Policy",
      value: cspDirectives.join("; "),
    },
  ];
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Advertise only shipped showcase files. Avoid probing missing optional assets on every play.
  env: {
    NEXT_PUBLIC_SHOWCASE_FILES: [
      "meet-kuro-audio.m4a",
      "meet-kuro-timeline.json",
      "meet-kuro-poster.jpg",
      "meet-kuro.wav",
      "meet-kuro.mp3",
      "meet-kuro-timing.json",
    ]
      .map(file => "/showcase/" + file).filter(url => existsSync("public" + url)).join(","),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: buildSecurityHeaders(),
      },
    ];
  },
};

export default nextConfig;
