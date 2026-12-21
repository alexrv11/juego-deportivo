import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@gannar/ui", "@gannar/types", "@gannar/db", "@gannar/risk-engine"],
  serverExternalPackages: ["@sentry/node", "@sentry/nextjs"],
};

export default config;
