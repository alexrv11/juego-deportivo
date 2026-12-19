import type { Bet } from "../entities/bet";

export interface BetRepository {
  findByReserveId(reserveId: string, client: unknown): Promise<Bet | null>;
  save(bet: Bet, client: unknown): Promise<void>;
  update(bet: Bet, client: unknown): Promise<void>;
  countRecentByPlayer(playerId: string, sinceMs: number, client: unknown): Promise<number>;
  sumActiveExposureByPlayer(playerId: string, client: unknown): Promise<number>;
  sumExposureByPlayerAndEvent(playerId: string, client: unknown): Promise<Record<string, number>>;
  recentStakesByPlayer(playerId: string, limit: number, client: unknown): Promise<Array<{ stake: number; createdAt: Date; eventId: string }>>;
  winLossCountByPlayer(playerId: string, limit: number, client: unknown): Promise<{ wins: number; total: number }>;
}
