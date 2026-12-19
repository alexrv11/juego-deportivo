import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { warningSignal } from "../value-objects/signal";

const WIN_RATE_THRESHOLD = 0.7;
const MIN_BETS = 10;

export class WinRateAnomalyPolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, _rules: RiskRule[]) {
    if (ctx.recentTotal < MIN_BETS) return null;

    const winRate = ctx.recentWins / ctx.recentTotal;

    if (winRate > WIN_RATE_THRESHOLD) {
      return warningSignal("WIN_RATE_ANOMALY", {
        winRate,
        wins: ctx.recentWins,
        total: ctx.recentTotal,
        threshold: WIN_RATE_THRESHOLD,
      });
    }
    return null;
  }
}
