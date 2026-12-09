import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // "pg" uses Node features, so keep it out of the bundler.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
