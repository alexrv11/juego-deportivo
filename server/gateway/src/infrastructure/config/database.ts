import { Pool } from "pg";

const DEFAULT_URL = "postgres://cashbet:cashbet_dev@localhost:5433/cashbet_risk";

export function createPool(): Pool {
  return new Pool({
    connectionString: process.env.DATABASE_URL || DEFAULT_URL,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}
