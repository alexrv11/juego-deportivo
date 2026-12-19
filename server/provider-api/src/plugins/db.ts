import fp from "fastify-plugin";
import { Pool } from "pg";
import type { FastifyInstance } from "fastify";

declare module "fastify" {
  interface FastifyInstance {
    pg: Pool;
  }
}

async function db(app: FastifyInstance) {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  await pool.query("SELECT 1");
  app.log.info("PostgreSQL connected");

  app.decorate("pg", pool);

  app.addHook("onClose", async () => {
    await pool.end();
  });
}

export const dbPlugin = fp(db, { name: "pg" });
