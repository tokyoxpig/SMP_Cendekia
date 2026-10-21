import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server mandiri untuk image Docker (T-09); `next start` tetap bisa dipakai
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react"],
  },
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
