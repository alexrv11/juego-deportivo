import type { EvaluationContext } from "../evaluator";

const WIN_RATE_THRESHOLD = 0.7; // 70% win rate is suspicious
const MIN_BETS_FOR_CHECK = 10;

export function checkWinRateAnomaly(ctx: EvaluationContext) {
  if (ctx.recentTotal < MIN_BETS_FOR_CHECK) return null;

  const winRate = ctx.recentWins / ctx.recentTotal;

  if (winRate > WIN_RATE_THRESHOLD) {
    return {
      code: "WIN_RATE_ANOMALY" as const,
      severity: "warning" as const,
      details: {
        winRate,
        wins: ctx.recentWins,
        total: ctx.recentTotal,
        threshold: WIN_RATE_THRESHOLD,
      },
    };
  }
  return null;
}
