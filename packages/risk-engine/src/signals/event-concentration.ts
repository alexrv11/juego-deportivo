import type { EvaluationContext } from "../evaluator";

export function checkEventConcentration(ctx: EvaluationContext) {
  const rule = ctx.rules.find(
    (r) => r.code === "MAX_EXPOSURE_PER_EVENT" && r.riskLevel === ctx.riskLevel && r.isActive
  );
  if (!rule) return null;

  for (const selection of ctx.selections) {
    const currentExposure = ctx.eventExposure[selection.eventId] ?? 0;
    const newExposure = currentExposure + ctx.stake;

    if (newExposure > rule.value) {
      return {
        code: "EVENT_CONCENTRATION" as const,
        severity: "critical" as const,
        details: {
          eventId: selection.eventId,
          currentExposure,
          newExposure,
          limit: rule.value,
        },
      };
    }
  }
  return null;
}
