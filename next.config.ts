import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

/**
 * This machine's IPv4 addresses, so a phone on the same network can open the
 * dev server at e.g. http://192.168.1.20:3000. Without them, `next dev`
 * blocks the page's dev requests and it never becomes interactive.
 * Development only; picked up when the dev server starts.
 */
const lanAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a?.family === "IPv4" && !a.internal)
  .map((a) => a?.address as string);

const nextConfig: NextConfig = {
  allowedDevOrigins: lanAddresses,
  // Self-contained server in .next/standalone, for the Docker image.
  output: "standalone",
  images: {
    // Album covers from Spotify.
    remotePatterns: [new URL("https://i.scdn.co/image/**")],
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
