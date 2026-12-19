import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { criticalSignal } from "../value-objects/signal";

export class MaxStakePolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, rules: RiskRule[]) {
    const rule = rules.find((r) => r.matches("MAX_STAKE", ctx.riskLevel));
    if (!rule) return null;

    if (ctx.stake > rule.value) {
      return criticalSignal("MAX_STAKE", {
        stake: ctx.stake,
        limit: rule.value,
        riskLevel: ctx.riskLevel,
      });
    }
    return null;
  }
}
