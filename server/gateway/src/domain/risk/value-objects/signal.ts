export type SignalCode =
  | "VELOCITY"
  | "STAKE_ESCALATION"
  | "EVENT_CONCENTRATION"
  | "TOTAL_EXPOSURE"
  | "MAX_STAKE"
  | "MAX_PAYOUT"
  | "LIVE_BET_LIMIT"
  | "WIN_RATE_ANOMALY"
  | "BLOCKED";

export type SignalSeverity = "info" | "warning" | "critical";

export interface Signal {
  code: SignalCode;
  severity: SignalSeverity;
  details: Record<string, unknown>;
}

export function criticalSignal(code: SignalCode, details: Record<string, unknown>): Signal {
  return { code, severity: "critical", details };
}

export function warningSignal(code: SignalCode, details: Record<string, unknown>): Signal {
  return { code, severity: "warning", details };
}
