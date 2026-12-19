import type { PoolClient } from "pg";
import type { WalletRepository } from "../../domain/wallet/repositories/wallet-repository";
import { PlayerWallet } from "../../domain/wallet/entities/player-wallet";

export class PgWalletRepository implements WalletRepository {
  async findByPlayerIdForUpdate(playerId: string, client: unknown): Promise<PlayerWallet | null> {
    const pg = client as PoolClient;
    // Support lookup by either external_id or internal UUID
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(playerId);
    const query = isUuid
      ? "SELECT id, balance, external_id FROM players WHERE id = $1 FOR UPDATE"
      : "SELECT id, balance, external_id FROM players WHERE external_id = $1 FOR UPDATE";
    const result = await pg.query(query, [playerId]);
    const row = result.rows[0];
    if (!row) return null;

    return PlayerWallet.fromPersistence(row.id, parseFloat(row.balance), "USD", row.external_id);
  }

  async save(wallet: PlayerWallet, client: unknown): Promise<void> {
    const pg = client as PoolClient;
    await pg.query(
      "UPDATE players SET balance = $1, updated_at = now() WHERE id = $2",
      [wallet.balance.amount, wallet.id]
    );
  }
}
