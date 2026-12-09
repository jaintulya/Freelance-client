import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongoose", "bcryptjs", "@react-pdf/renderer"],
};

export default nextConfig;
