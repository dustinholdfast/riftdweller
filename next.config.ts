import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produce a self-contained server bundle for the minimal Docker runtime image.
  output: "standalone",
  // Dev server is often opened as http://hermes:<port> (or the LAN IP), not localhost.
  allowedDevOrigins: ["hermes", "192.168.6.140"],
};

export default nextConfig;
