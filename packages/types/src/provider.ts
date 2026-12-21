export interface ProviderSelection {
  eventId: string;
  market: string;
  odds: string;
  isLive: boolean;
}

export interface ReserveRequest {
  source: string;
  reserveId: string;
  playerId: string;
  currency: string;
  stake: string;
  potentialPayout: string;
  selections: ProviderSelection[];
}

export interface ReserveResponse {
  reserveId: string;
  status: "accepted" | "rejected";
  reason?: string;
  signals?: Array<{ code: string; severity: string }>;
}

export interface DebitRequest {
  source: string;
  reserveId: string;
  playerId: string;
}

export interface DebitResponse {
  reserveId: string;
  status: "confirmed" | "not_found" | "invalid_state";
}

export interface SettleRequest {
  source: string;
  reserveId: string;
  playerId: string;
  result: "won" | "lost";
  payout?: string;
}

export interface SettleResponse {
  reserveId: string;
  status: "settled" | "not_found" | "invalid_state";
  balanceAfter?: number;
}

export interface CancelRequest {
  source: string;
  reserveId: string;
  playerId: string;
}

export interface CancelResponse {
  reserveId: string;
  status: "cancelled" | "not_found" | "invalid_state";
}

export interface CashOutRequest {
  source: string;
  reserveId: string;
  playerId: string;
}

export interface CashOutResponse {
  reserveId: string;
  status: "cashed_out" | "not_found" | "invalid_state";
  cashOutAmount?: number;
  balanceAfter?: number;
}
