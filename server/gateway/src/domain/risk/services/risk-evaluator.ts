import type { RiskPolicy, PolicyContext } from "../policies/policy";
import type { RiskRule } from "../entities/risk-rule";
import type { Signal } from "../value-objects/signal";
import { MaxStakePolicy } from "../policies/max-stake.policy";
import { MaxPayoutPolicy } from "../policies/max-payout.policy";
import { VelocityPolicy } from "../policies/velocity.policy";
import { EventConcentrationPolicy } from "../policies/event-concentration.policy";
import { TotalExposurePolicy } from "../policies/total-exposure.policy";
import { LiveBetLimitPolicy } from "../policies/live-bet-limit.policy";
import { StakeEscalationPolicy } from "../policies/stake-escalation.policy";
import { WinRateAnomalyPolicy } from "../policies/win-rate-anomaly.policy";

export interface RiskEvaluation {
  accepted: boolean;
  signals: Signal[];
  reason: string;
}

export class RiskEvaluator {
  private readonly policies: RiskPolicy[] = [
    new MaxStakePolicy(),
    new MaxPayoutPolicy(),
    new VelocityPolicy(),
    new EventConcentrationPolicy(),
    new TotalExposurePolicy(),
    new LiveBetLimitPolicy(),
    new StakeEscalationPolicy(),
    new WinRateAnomalyPolicy(),
  ];

  evaluate(ctx: PolicyContext, rules: RiskRule[]): RiskEvaluation {
    if (ctx.riskLevel === "BLOCKED") {
      return {
        accepted: false,
        signals: [{ code: "BLOCKED", severity: "critical" as const, details: { riskLevel: "BLOCKED" } }],
        reason: "Player is blocked",
      };
    }

    const signals: Signal[] = [];
    for (const policy of this.policies) {
      const signal = policy.evaluate(ctx, rules);
      if (signal) signals.push(signal);
    }

    const hasCritical = signals.some((s) => s.severity === "critical");

    return {
      accepted: !hasCritical,
      signals,
      reason: hasCritical
        ? signals.filter((s) => s.severity === "critical").map((s) => s.code).join(", ")
        : "All checks passed",
    };
  }
}
