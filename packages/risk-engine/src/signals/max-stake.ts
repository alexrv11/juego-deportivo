import type { EvaluationContext } from "../evaluator";

export function checkMaxStake(ctx: EvaluationContext) {
  const rule = ctx.rules.find(
    (r) => r.code === "MAX_STAKE" && r.riskLevel === ctx.riskLevel && r.isActive
  );
  if (!rule) return null;

  if (ctx.stake > rule.value) {
    return {
      code: "MAX_STAKE" as const,
      severity: "critical" as const,
      details: { stake: ctx.stake, limit: rule.value, riskLevel: ctx.riskLevel },
    };
  }
  return null;
}
