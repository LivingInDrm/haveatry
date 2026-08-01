import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker 构建时设 BUILD_STANDALONE=1，产出自带 node_modules 的精简 server.js；
  // 直接 npm start 时不需要，避免 next start 报警告。
  ...(process.env.BUILD_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    // 商品图默认由 /api/img 本地生成，无外链依赖。
    // 接入图床后在这里加白名单，例如 Cloudflare R2 / 阿里云 OSS。
    remotePatterns: [],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
