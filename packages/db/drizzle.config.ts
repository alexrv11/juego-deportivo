import { defineConfig } from "drizzle-kit";

const DEFAULT_URL = "postgres://cashbet:cashbet_dev@localhost:5433/cashbet_risk";

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./src/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL || DEFAULT_URL,
  },
});
