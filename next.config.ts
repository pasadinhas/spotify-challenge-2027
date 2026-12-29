import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
