import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server mandiri untuk image Docker (T-09); `next start` tetap bisa dipakai
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react"],
  },
};

export default nextConfig;
