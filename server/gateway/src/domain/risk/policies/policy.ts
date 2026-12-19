import type { Signal } from "../value-objects/signal";
import type { RiskRule } from "../entities/risk-rule";
import type { RiskLevelValue } from "../value-objects/risk-level";

export interface PolicyContext {
  playerId: string;
  riskLevel: RiskLevelValue;
  stake: number;
  potentialPayout: number;
  selections: Array<{ eventId: string; odds: number; isLive: boolean }>;
  recentBets: Array<{ stake: number; createdAt: Date; eventId: string }>;
  recentWins: number;
  recentTotal: number;
  activeExposure: number;
  eventExposure: Record<string, number>;
}

export interface RiskPolicy {
  evaluate(ctx: PolicyContext, rules: RiskRule[]): Signal | null;
}
