import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { criticalSignal } from "../value-objects/signal";

const ONE_MINUTE = 60_000;

export class VelocityPolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, rules: RiskRule[]) {
    const rule = rules.find((r) => r.matches("MAX_BETS_PER_MINUTE", ctx.riskLevel));
    if (!rule) return null;

    const cutoff = new Date(Date.now() - ONE_MINUTE);
    const recentCount = ctx.recentBets.filter((b) => b.createdAt > cutoff).length;

    if (recentCount >= rule.value) {
      return criticalSignal("VELOCITY", {
        count: recentCount,
        limit: rule.value,
        windowMs: ONE_MINUTE,
      });
    }
    return null;
  }
}
