import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-lib", "@neondatabase/serverless"],
  typescript: { ignoreBuildErrors: false },
};

export default nextConfig;
