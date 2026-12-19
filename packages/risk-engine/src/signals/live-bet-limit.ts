import type { EvaluationContext } from "../evaluator";

export function checkLiveBetLimit(ctx: EvaluationContext) {
  const hasLive = ctx.selections.some((s) => s.isLive);
  if (!hasLive) return null;

  const rule = ctx.rules.find(
    (r) => r.code === "MAX_LIVE_STAKE" && r.riskLevel === ctx.riskLevel && r.isActive
  );
  if (!rule) return null;

  if (ctx.stake > rule.value) {
    return {
      code: "LIVE_BET_LIMIT" as const,
      severity: "critical" as const,
      details: { stake: ctx.stake, limit: rule.value, riskLevel: ctx.riskLevel },
    };
  }
  return null;
}
