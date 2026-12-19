import type { Pool, PoolClient } from "pg";

export class WalletService {
  constructor(private pool: Pool) {}

  async lockPlayer(client: PoolClient, playerId: string) {
    const result = await client.query(
      "SELECT id, balance, risk_level, risk_score FROM players WHERE id = $1 FOR UPDATE",
      [playerId]
    );
    return result.rows[0] ?? null;
  }

  async deductBalance(client: PoolClient, playerId: string, amount: number) {
    const result = await client.query(
      "UPDATE players SET balance = balance - $1, updated_at = now() WHERE id = $2 RETURNING balance",
      [amount, playerId]
    );
    return Number(result.rows[0].balance);
  }

  async addBalance(client: PoolClient, playerId: string, amount: number) {
    const result = await client.query(
      "UPDATE players SET balance = balance + $1, updated_at = now() WHERE id = $2 RETURNING balance",
      [amount, playerId]
    );
    return Number(result.rows[0].balance);
  }
}
