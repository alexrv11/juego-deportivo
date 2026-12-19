import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { criticalSignal } from "../value-objects/signal";

export class TotalExposurePolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, rules: RiskRule[]) {
    const rule = rules.find((r) => r.matches("MAX_TOTAL_EXPOSURE", ctx.riskLevel));
    if (!rule) return null;

    const projected = ctx.activeExposure + ctx.stake;

    if (projected > rule.value) {
      return criticalSignal("TOTAL_EXPOSURE", {
        current: ctx.activeExposure,
        projected,
        limit: rule.value,
      });
    }
    return null;
  }
}
