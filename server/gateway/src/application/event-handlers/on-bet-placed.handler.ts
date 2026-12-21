import type { Pool } from "pg";
import type { DomainEvent } from "../../domain/shared/domain-event";
import type { RiskRepository } from "../../domain/risk/repositories/risk-repository";
import type { SignalCode } from "../../domain/risk/value-objects/signal";

export class OnBetPlacedHandler {
  constructor(
    private pool: Pool,
    private riskRepo: RiskRepository,
  ) {}

  async handle(event: DomainEvent): Promise<void> {
    if (event.name !== "BetPlaced") return;

    const { betId, playerId } = event.payload as {
      betId: string;
      playerId: string;
    };

    const client = await this.pool.connect();
    try {
      // Fetch signals that were recorded for this bet during reserve
      const { rows } = await client.query(
        "SELECT signal_code FROM risk_signals WHERE bet_id = $1",
        [betId],
      );

      if (rows.length === 0) return;

      const signalCodes = rows.map((r: { signal_code: string }) => r.signal_code as SignalCode);

      const profile = await this.riskRepo.findProfileByPlayerId(playerId, client);
      if (!profile) return;

      profile.applySignals(signalCodes);
      await this.riskRepo.saveProfile(profile, client);
    } finally {
      client.release();
    }
  }
}
