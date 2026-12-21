import { pool } from "./client";

async function reset() {
  const client = await pool.connect();
  try {
    await client.query(`
      DROP SCHEMA IF EXISTS drizzle CASCADE;
      DROP SCHEMA public CASCADE;
      CREATE SCHEMA public;
      GRANT ALL ON SCHEMA public TO public;
      GRANT ALL ON SCHEMA public TO cashbet;
    `);
    console.log("Database reset: all tables dropped");
  } finally {
    client.release();
    await pool.end();
  }
}

reset();
