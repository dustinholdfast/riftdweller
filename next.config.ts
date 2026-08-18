import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server is often opened as http://hermes:<port> (or the LAN IP), not localhost.
  allowedDevOrigins: ["hermes", "192.168.6.140"],
};

export default nextConfig;
