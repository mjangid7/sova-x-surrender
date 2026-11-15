import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@surrender/shared", "@surrender/ui"],
};

export default config;
