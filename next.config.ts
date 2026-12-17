import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Refresh on navigation across deployments. Forms already open handle
  // obsolete actions separately, preserving the user's input in that tab.
  deploymentId:
    process.env.RAILWAY_DEPLOYMENT_ID || process.env.RAILWAY_GIT_COMMIT_SHA,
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
