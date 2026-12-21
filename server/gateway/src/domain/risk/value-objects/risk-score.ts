import type { SignalCode } from "./signal";

const SIGNAL_POINTS: Record<SignalCode, number> = {
  VELOCITY: 10,
  STAKE_ESCALATION: 8,
  WIN_RATE_ANOMALY: 15,
  EVENT_CONCENTRATION: 5,
  TOTAL_EXPOSURE: 5,
  MAX_STAKE: 3,
  MAX_PAYOUT: 3,
  LIVE_BET_LIMIT: 3,
  BLOCKED: 0,
};

export class RiskScore {
  constructor(public readonly value: number) {
    if (value < 0) throw new Error("RiskScore cannot be negative");
  }

  add(signals: SignalCode[]): RiskScore {
    let score = this.value;
    for (const signal of signals) {
      score += SIGNAL_POINTS[signal] ?? 0;
    }
    return new RiskScore(score);
  }

  decay(hours: number): RiskScore {
    return new RiskScore(Math.max(0, this.value - hours));
  }

  static zero(): RiskScore {
    return new RiskScore(0);
  }
}
