import type { EvaluationContext } from "../evaluator";

export function checkVelocity(ctx: EvaluationContext) {
  const rule = ctx.rules.find(
    (r) => r.code === "MAX_BETS_PER_MINUTE" && r.riskLevel === ctx.riskLevel && r.isActive
  );
  if (!rule) return null;

  const oneMinuteAgo = new Date(Date.now() - 60_000);
  const recentCount = ctx.recentBets.filter(
    (b) => b.createdAt > oneMinuteAgo
  ).length;

  if (recentCount >= rule.value) {
    return {
      code: "VELOCITY" as const,
      severity: "critical" as const,
      details: { count: recentCount, limit: rule.value, windowMs: 60_000 },
    };
  }
  return null;
}
