import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@gannar/ui", "@gannar/types", "@gannar/db"],
};

export default config;
