import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { criticalSignal } from "../value-objects/signal";

export class MaxPayoutPolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, rules: RiskRule[]) {
    const rule = rules.find((r) => r.matches("MAX_PAYOUT", ctx.riskLevel));
    if (!rule) return null;

    if (ctx.potentialPayout > rule.value) {
      return criticalSignal("MAX_PAYOUT", {
        payout: ctx.potentialPayout,
        limit: rule.value,
        riskLevel: ctx.riskLevel,
      });
    }
    return null;
  }
}
