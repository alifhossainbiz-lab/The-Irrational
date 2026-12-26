import type { NextConfig } from "next";

// The website itself is the static project in public/ (the same files that go
// into the ZIP). Next.js only serves it and provides /api/health.
const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/index.html" }],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
