import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: '/login', destination: '/#reis-openen', permanent: false },
      { source: '/mijn-account', destination: '/reisplanner?start=1', permanent: false },
      { source: '/mijn-account/:path*', destination: '/reisplanner?start=1', permanent: false },
    ];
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

import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
