import type { RiskPolicy, PolicyContext } from "./policy";
import type { RiskRule } from "../entities/risk-rule";
import { criticalSignal } from "../value-objects/signal";

export class EventConcentrationPolicy implements RiskPolicy {
  evaluate(ctx: PolicyContext, rules: RiskRule[]) {
    const rule = rules.find((r) => r.matches("MAX_EXPOSURE_PER_EVENT", ctx.riskLevel));
    if (!rule) return null;

    for (const selection of ctx.selections) {
      const current = ctx.eventExposure[selection.eventId] ?? 0;
      const projected = current + ctx.stake;

      if (projected > rule.value) {
        return criticalSignal("EVENT_CONCENTRATION", {
          eventId: selection.eventId,
          currentExposure: current,
          projectedExposure: projected,
          limit: rule.value,
        });
      }
    }
    return null;
  }
}
