import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const nestUrl = process.env.NEST_BACKEND_URL;
    if (!nestUrl) return [];
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${nestUrl.replace(/\/$/, "")}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
