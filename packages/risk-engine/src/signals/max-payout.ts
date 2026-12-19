import type { EvaluationContext } from "../evaluator";

export function checkMaxPayout(ctx: EvaluationContext) {
  const rule = ctx.rules.find(
    (r) => r.code === "MAX_PAYOUT" && r.riskLevel === ctx.riskLevel && r.isActive
  );
  if (!rule) return null;

  if (ctx.potentialPayout > rule.value) {
    return {
      code: "MAX_PAYOUT" as const,
      severity: "critical" as const,
      details: { payout: ctx.potentialPayout, limit: rule.value, riskLevel: ctx.riskLevel },
    };
  }
  return null;
}
