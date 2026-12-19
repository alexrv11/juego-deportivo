import type { RiskLevel, SignalCode } from "@gannar/types";

const signalPoints: Record<SignalCode, number> = {
  VELOCITY: 10,
  STAKE_ESCALATION: 8,
  WIN_RATE_ANOMALY: 15,
  EVENT_CONCENTRATION: 5,
  TOTAL_EXPOSURE: 5,
  MAX_STAKE: 3,
  MAX_PAYOUT: 3,
  LIVE_BET_LIMIT: 3,
};

export function calculateRiskScore(
  currentScore: number,
  triggeredSignals: SignalCode[]
): number {
  let score = currentScore;
  for (const signal of triggeredSignals) {
    score += signalPoints[signal] ?? 0;
  }
  return Math.max(0, score);
}

export function getRiskLevelFromScore(score: number): RiskLevel {
  if (score >= 80) return "BLOCKED";
  if (score >= 50) return "HIGH";
  if (score >= 20) return "MEDIUM";
  return "LOW";
}
