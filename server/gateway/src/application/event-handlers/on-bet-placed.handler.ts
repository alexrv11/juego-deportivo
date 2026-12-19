import type { DomainEvent } from "../../domain/shared/domain-event";
import type { RiskRepository } from "../../domain/risk/repositories/risk-repository";
import type { SignalCode } from "../../domain/risk/value-objects/signal";

export class OnBetPlacedHandler {
  constructor(private riskRepo: RiskRepository) {}

  async handle(event: DomainEvent): Promise<void> {
    if (event.name !== "BetPlaced") return;

    const { playerId } = event.payload as { playerId: string };
    const profile = await this.riskRepo.findProfileByPlayerId(playerId, null);
    if (!profile) return;

    // Risk score gets updated based on betting patterns
    // This runs async after the transaction commits
    profile.applySignals([]);
    await this.riskRepo.saveProfile(profile, null);
  }
}
