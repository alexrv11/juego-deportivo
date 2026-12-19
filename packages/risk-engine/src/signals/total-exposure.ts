import type { EvaluationContext } from "../evaluator";

export function checkTotalExposure(ctx: EvaluationContext) {
  const rule = ctx.rules.find(
    (r) => r.code === "MAX_TOTAL_EXPOSURE" && r.riskLevel === ctx.riskLevel && r.isActive
  );
  if (!rule) return null;

  const newTotal = ctx.activeExposure + ctx.stake;

  if (newTotal > rule.value) {
    return {
      code: "TOTAL_EXPOSURE" as const,
      severity: "critical" as const,
      details: { current: ctx.activeExposure, new: newTotal, limit: rule.value },
    };
  }
  return null;
}
