import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Allow forms/actions when the app is shared through a tunnel (bash run.sh share).
      allowedOrigins: ["*.trycloudflare.com", "*.ngrok-free.app", "*.ngrok.app"],
    },
  },
};

export default nextConfig;
