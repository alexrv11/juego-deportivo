import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@gannar/ui", "@gannar/types"],
  serverExternalPackages: ["@sentry/node", "@sentry/nextjs"],
};

export default config;
