import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@surrender/shared", "@surrender/ui"],
  // The app's web build lives in public/app (scripts/copy-app.mjs). It is a single-page
  // app, so any /app path that isn't a file gets its index.html and the app routes it.
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [
        { source: "/app", destination: "/app/index.html" },
        { source: "/app/:path*", destination: "/app/index.html" },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/app/_expo/:path*",
        headers: [{ key: "cache-control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/app/:path*",
        headers: [{ key: "referrer-policy", value: "no-referrer" }],
      },
    ];
  },
};

export default config;
