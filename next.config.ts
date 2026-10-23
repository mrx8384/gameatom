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
    ];
  },
};

export default nextConfig;
