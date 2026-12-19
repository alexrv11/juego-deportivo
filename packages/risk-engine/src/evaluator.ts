import type { RiskLevel, RiskRule, RiskEvaluation, SignalCode, SignalSeverity } from "@gannar/types";
import { checkMaxStake } from "./signals/max-stake";
import { checkMaxPayout } from "./signals/max-payout";
import { checkVelocity } from "./signals/velocity";
import { checkEventConcentration } from "./signals/event-concentration";
import { checkTotalExposure } from "./signals/total-exposure";
import { checkLiveBetLimit } from "./signals/live-bet-limit";
import { checkStakeEscalation } from "./signals/stake-escalation";
import { checkWinRateAnomaly } from "./signals/win-rate-anomaly";

export interface EvaluationContext {
  playerId: string;
  riskLevel: RiskLevel;
  stake: number;
  potentialPayout: number;
  selections: Array<{ eventId: string; odds: number; isLive: boolean }>;
  recentBets: Array<{ stake: number; createdAt: Date; eventId: string }>;
  recentWins: number;
  recentTotal: number;
  activeExposure: number;
  eventExposure: Record<string, number>;
  rules: RiskRule[];
}

interface Signal {
  code: SignalCode;
  severity: SignalSeverity;
  details: Record<string, unknown>;
}

type SignalChecker = (ctx: EvaluationContext) => Signal | null;

const checkers: SignalChecker[] = [
  checkMaxStake,
  checkMaxPayout,
  checkVelocity,
  checkEventConcentration,
  checkTotalExposure,
  checkLiveBetLimit,
  checkStakeEscalation,
  checkWinRateAnomaly,
];

export function evaluate(ctx: EvaluationContext): RiskEvaluation {
  if (ctx.riskLevel === "BLOCKED") {
    return {
      accepted: false,
      signals: [],
      reason: "Player is blocked",
    };
  }

  const signals: Signal[] = [];

  for (const check of checkers) {
    const signal = check(ctx);
    if (signal) {
      signals.push(signal);
    }
  }

  const hasCritical = signals.some((s) => s.severity === "critical");

  return {
    accepted: !hasCritical,
    signals,
    reason: hasCritical
      ? signals
          .filter((s) => s.severity === "critical")
          .map((s) => s.code)
          .join(", ")
      : "All checks passed",
  };
}
