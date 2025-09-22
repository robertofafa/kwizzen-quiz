import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  eslint: {
    // Allow deployment to proceed even if there are ESLint errors
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
