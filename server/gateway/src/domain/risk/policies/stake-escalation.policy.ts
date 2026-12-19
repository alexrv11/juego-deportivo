import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { warningSignal } from "../value-objects/signal";

const ESCALATION_THRESHOLD = 3;

export class StakeEscalationPolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, _rules: RiskRule[]) {
    if (ctx.recentBets.length < 3) return null;

    const recentStakes = ctx.recentBets.slice(-10).map((b) => b.stake);
    const avg = recentStakes.reduce((sum, s) => sum + s, 0) / recentStakes.length;
    if (avg === 0) return null;

    const ratio = ctx.stake / avg;

    if (ratio > ESCALATION_THRESHOLD) {
      return warningSignal("STAKE_ESCALATION", {
        currentStake: ctx.stake,
        avgRecent: avg,
        ratio,
        threshold: ESCALATION_THRESHOLD,
      });
    }
    return null;
  }
}
