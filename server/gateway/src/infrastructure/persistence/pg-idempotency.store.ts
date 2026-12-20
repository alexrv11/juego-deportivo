import type { PoolClient } from "pg";
import type { IdempotencyService, ClaimResult } from "../../application/services/idempotency.service";

const LOCK_TIMEOUT_SECONDS = 60;
const TTL_HOURS = 24;

export class PgIdempotencyStore implements IdempotencyService {
  /**
   * Atomically claim an idempotency key scoped by user (player).
   * The INSERT acts as a distributed lock — only one request can claim a key.
   *
   * Composite PK (user_id, idempotency_key) follows Stripe's pattern.
   * The `source` column identifies which provider/partner originated the request.
   */
  async claim(userId: string, key: string, source: string, fingerprint: string, client: unknown): Promise<ClaimResult> {
    const pg = client as PoolClient;

    // Atomic claim: INSERT or DO NOTHING if key exists
    const inserted = await pg.query(
      `INSERT INTO idempotency_keys (user_id, idempotency_key, source, fingerprint, status, locked_at, expires_at)
       VALUES ($1, $2, $3, $4, 'in_progress', now(), now() + INTERVAL '${TTL_HOURS} hours')
       ON CONFLICT (user_id, idempotency_key) DO NOTHING
       RETURNING idempotency_key`,
      [userId, key, source, fingerprint]
    );

    // We won the race — key is claimed
    if (inserted.rowCount && inserted.rowCount > 0) {
      return { status: "claimed" };
    }

    // Key already exists — read the existing row
    const existing = await pg.query(
      `SELECT fingerprint, status, locked_at, response_body
         FROM idempotency_keys
        WHERE user_id = $1 AND idempotency_key = $2`,
      [userId, key]
    );

    const row = existing.rows[0];
    if (!row) {
      // Deleted between INSERT and SELECT (expired) — re-attempt claim
      const retried = await pg.query(
        `INSERT INTO idempotency_keys (user_id, idempotency_key, source, fingerprint, status, locked_at, expires_at)
         VALUES ($1, $2, $3, $4, 'in_progress', now(), now() + INTERVAL '${TTL_HOURS} hours')
         ON CONFLICT (user_id, idempotency_key) DO NOTHING
         RETURNING idempotency_key`,
        [userId, key, source, fingerprint]
      );
      return retried.rowCount && retried.rowCount > 0
        ? { status: "claimed" }
        : { status: "in_progress" };
    }

    // Fingerprint mismatch: same key, different request params
    if (row.fingerprint !== fingerprint) {
      return { status: "fingerprint_mismatch" };
    }

    // Already completed — replay cached response
    if (row.status === "completed") {
      return { status: "completed", response: row.response_body };
    }

    // Still in progress — check for stale lock (crash recovery)
    if (row.status === "in_progress" || row.status === "failed") {
      const lockedAt = new Date(row.locked_at).getTime();
      const staleThreshold = Date.now() - LOCK_TIMEOUT_SECONDS * 1000;

      if (lockedAt < staleThreshold) {
        // Stale lock — reclaim it
        const reclaimed = await pg.query(
          `UPDATE idempotency_keys
              SET locked_at = now(), status = 'in_progress'
            WHERE user_id = $1 AND idempotency_key = $2
              AND status IN ('in_progress', 'failed')
              AND locked_at < now() - INTERVAL '${LOCK_TIMEOUT_SECONDS} seconds'
            RETURNING idempotency_key`,
          [userId, key]
        );

        if (reclaimed.rowCount && reclaimed.rowCount > 0) {
          return { status: "claimed" };
        }
      }

      // Lock is fresh — another request is actively processing
      return { status: "in_progress" };
    }

    return { status: "in_progress" };
  }

  /**
   * Mark a claimed key as completed with its cached response.
   */
  async complete(userId: string, key: string, responseCode: number, response: unknown, client: unknown): Promise<void> {
    const pg = client as PoolClient;
    await pg.query(
      `UPDATE idempotency_keys
          SET status = 'completed',
              response_code = $3,
              response_body = $4
        WHERE user_id = $1 AND idempotency_key = $2 AND status = 'in_progress'`,
      [userId, key, responseCode, JSON.stringify(response)]
    );
  }

  /**
   * Mark a claimed key as failed. Allows future retries to reclaim
   * the key after the lock timeout expires.
   */
  async fail(userId: string, key: string, client: unknown): Promise<void> {
    const pg = client as PoolClient;
    await pg.query(
      `UPDATE idempotency_keys SET status = 'failed'
        WHERE user_id = $1 AND idempotency_key = $2`,
      [userId, key]
    );
  }
}
