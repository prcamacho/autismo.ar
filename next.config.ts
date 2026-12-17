import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  experimental: {
    // Leave room for a 2 MB profile photo and multipart form fields. The server
    // validates image size/format and reserves upload quota before decoding.
    serverActions: { bodySizeLimit: "3mb" },
  },
};

export default nextConfig;
