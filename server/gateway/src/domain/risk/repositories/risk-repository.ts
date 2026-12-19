import type { RiskProfile } from "../entities/risk-profile";
import type { RiskRule } from "../entities/risk-rule";
import type { Signal } from "../value-objects/signal";

export interface RiskRepository {
  findProfileByPlayerId(playerId: string, client: unknown): Promise<RiskProfile | null>;
  saveProfile(profile: RiskProfile, client: unknown): Promise<void>;
  findActiveRules(): Promise<RiskRule[]>;
  saveSignals(betId: string, playerId: string, signals: Signal[], client: unknown): Promise<void>;
}
