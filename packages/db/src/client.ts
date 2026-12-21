import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const DEFAULT_URL = "postgres://cashbet:cashbet_dev@localhost:5433/cashbet_risk";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || DEFAULT_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

export const db = drizzle(pool, { schema });
export { pool };
