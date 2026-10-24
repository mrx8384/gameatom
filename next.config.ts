import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Same policy shape as the main site (mrx8384/gamenetsite): everything is served from this origin,
 * no external CDNs at runtime (Iranian hosting). three.js needs nothing beyond this; GLTF decoders
 * (Draco/Meshopt), when added, must be self-hosted under /public/atom-world.
 */
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': lets the self-hosted Draco / Meshopt decoders compile WebAssembly (not JS eval)
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  // blob: — textures embedded in GLB files are decoded from in-page blob URLs
  `connect-src 'self' blob:${isProd ? "" : " ws: wss:"}`,
  "media-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // the offline worker and its file list must never be served stale
        source: "/atom-world/:file(sw\\.js|offline-manifest\\.json)",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        // lets the worker (in /atom-world/) control the page /atom-world itself — and nothing else
        source: "/atom-world/sw.js",
        headers: [{ key: "Service-Worker-Allowed", value: "/atom-world" }],
      },
    ];
  },
};

export default nextConfig;
