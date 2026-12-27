import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    }];
  },
  async rewrites() {
    const backendOrigin =
      process.env.TRIP_DIARY_API_ORIGIN ||
      (process.env.NODE_ENV === "development" ? "http://127.0.0.1:3001" : "");

    if (!backendOrigin) return [];

    const origin = new URL(backendOrigin).origin;
    return [{ source: "/api/:path*", destination: `${origin}/api/:path*` }];
  },
};

export default nextConfig;
