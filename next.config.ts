import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const isBuild = process.env.NODE_ENV === "production";

/**
 * This machine's LAN IPv4 addresses (e.g. 192.168.x.x), so the dev site also
 * works — scripts, hot reload and all — when opened from a phone on the same Wi-Fi.
 * Next.js blocks dev resources for any other origin by default.
 */
const lanAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n!.address);

const nextConfig: NextConfig = {
  // Fully static site: every book and chapter is pre-rendered at build time.
  // Only for `next build`: in dev, export mode throws on unknown URLs instead
  // of rendering the 404 page.
  output: isBuild ? "export" : undefined,
  // The desk (server/) cannot be static. A Netlify function answers for it on the live site, and in
  // dev its .dev.ts route does; a build does not see that file.
  ...(isBuild ? {} : { pageExtensions: ["dev.ts", "tsx", "ts", "jsx", "js"] }),
  // Whether there is a desk to ask, so that pages do not offer one that would only turn readers away.
  env: { NEXT_PUBLIC_DESK: process.env.CONTEXT_DEV_API_KEY ? "open" : "" },
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { root: process.cwd() },
  allowedDevOrigins: lanAddresses,
};

export default nextConfig;
