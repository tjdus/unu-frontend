import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // 응답 헤더에 X-Powered-By: Next.js를 붙이지 않는다.
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "placehold.co",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "8080",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
