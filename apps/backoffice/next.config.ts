import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@cashbet/ui", "@cashbet/types", "@cashbet/db", "@cashbet/risk-engine"],
  serverExternalPackages: ["@sentry/node", "@sentry/nextjs"],
};

export default config;
