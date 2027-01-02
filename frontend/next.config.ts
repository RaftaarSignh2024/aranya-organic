import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const nestUrl = process.env.NEST_BACKEND_URL;
    return {
      beforeFiles: nestUrl
        ? [
            {
              source: "/api/:path*",
              destination: `${nestUrl.replace(/\/$/, "")}/api/:path*`,
            },
          ]
        : [],
      afterFiles: [
        {
          source:
            "/:category((?!admin|api|_next|images|product|account|cart|checkout|login|shop|return-policy).*)/:slug",
          destination: "/product/:slug",
        },
      ],
    };
  },
};

export default nextConfig;
