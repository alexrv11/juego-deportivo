import type { PoolClient } from "pg";

export class IdempotencyService {
  async check(client: PoolClient, key: string): Promise<string | null> {
    const result = await client.query(
      "SELECT idempotency_key FROM transactions WHERE idempotency_key = $1 LIMIT 1",
      [key]
    );
    return result.rows[0]?.idempotency_key ?? null;
  }

  async record(
    client: PoolClient,
    params: {
      idempotencyKey: string;
      playerId: string;
      betId: string;
      type: string;
      amount: number;
      balanceAfter: number;
    }
  ) {
    await client.query(
      `INSERT INTO transactions (idempotency_key, player_id, bet_id, type, amount, balance_after)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.idempotencyKey,
        params.playerId,
        params.betId,
        params.type,
        params.amount,
        params.balanceAfter,
      ]
    );
  }
}
