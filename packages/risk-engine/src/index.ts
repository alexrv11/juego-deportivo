// Risk engine domain logic has moved to server/gateway/src/domain/risk/
// This package re-exports types for use by backoffice and simulator apps.

export type {
  SignalCode,
  SignalSeverity,
  RiskEvaluation,
  RiskRule,
  RiskSignal,
} from "@cashbet/types";
