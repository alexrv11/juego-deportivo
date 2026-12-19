import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { criticalSignal } from "../value-objects/signal";

export class LiveBetLimitPolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, rules: RiskRule[]) {
    const hasLive = ctx.selections.some((s) => s.isLive);
    if (!hasLive) return null;

    const rule = rules.find((r) => r.matches("MAX_LIVE_STAKE", ctx.riskLevel));
    if (!rule) return null;

    if (ctx.stake > rule.value) {
      return criticalSignal("LIVE_BET_LIMIT", {
        stake: ctx.stake,
        limit: rule.value,
        riskLevel: ctx.riskLevel,
      });
    }
    return null;
  }
}
