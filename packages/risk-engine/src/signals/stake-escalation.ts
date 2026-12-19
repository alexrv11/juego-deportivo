import type { EvaluationContext } from "../evaluator";

const ESCALATION_THRESHOLD = 3; // 300% increase

export function checkStakeEscalation(ctx: EvaluationContext) {
  if (ctx.recentBets.length < 3) return null;

  const recentStakes = ctx.recentBets
    .slice(-10)
    .map((b) => b.stake);

  const avgStake =
    recentStakes.reduce((sum, s) => sum + s, 0) / recentStakes.length;

  if (avgStake === 0) return null;

  const ratio = ctx.stake / avgStake;

  if (ratio > ESCALATION_THRESHOLD) {
    return {
      code: "STAKE_ESCALATION" as const,
      severity: "warning" as const,
      details: { currentStake: ctx.stake, avgRecent: avgStake, ratio },
    };
  }
  return null;
}
