import type { PlayerWallet } from "../entities/player-wallet";

export interface WalletRepository {
  findByPlayerIdForUpdate(playerId: string, client: unknown): Promise<PlayerWallet | null>;
  save(wallet: PlayerWallet, client: unknown): Promise<void>;
}
