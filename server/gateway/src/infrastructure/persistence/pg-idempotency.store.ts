import type { PoolClient } from "pg";
import type { IdempotencyService } from "../../application/services/idempotency.service";

export class PgIdempotencyStore implements IdempotencyService {
  async check(key: string, client: unknown): Promise<unknown | null> {
    const pg = client as PoolClient;
    const result = await pg.query(
      "SELECT response FROM idempotency_store WHERE key = $1",
      [key]
    );
    return result.rows[0]?.response ?? null;
  }

  async record(key: string, response: unknown, client: unknown): Promise<void> {
    const pg = client as PoolClient;
    await pg.query(
      "INSERT INTO idempotency_store (key, response) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING",
      [key, JSON.stringify(response)]
    );
  }
}
