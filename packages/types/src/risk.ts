import type { RiskLevel } from "./player";

export type SignalCode =
  | "VELOCITY"
  | "STAKE_ESCALATION"
  | "EVENT_CONCENTRATION"
  | "TOTAL_EXPOSURE"
  | "MAX_STAKE"
  | "MAX_PAYOUT"
  | "LIVE_BET_LIMIT"
  | "WIN_RATE_ANOMALY";

export type SignalSeverity = "info" | "warning" | "critical";

export interface RiskSignal {
  id: string;
  betId: string;
  playerId: string;
  signalCode: SignalCode;
  severity: SignalSeverity;
  details: Record<string, unknown>;
  createdAt: Date;
}

export interface RiskRule {
  id: string;
  code: string;
  name: string;
  description: string | null;
  riskLevel: RiskLevel;
  value: number;
  isActive: boolean;
  updatedAt: Date;
}

export interface RuleChangeLog {
  id: string;
  ruleId: string;
  oldValue: number;
  newValue: number;
  changedBy: string;
  changedAt: Date;
}

export interface RiskEvaluation {
  accepted: boolean;
  signals: Array<{
    code: SignalCode;
    severity: SignalSeverity;
    details: Record<string, unknown>;
  }>;
  reason: string;
}
