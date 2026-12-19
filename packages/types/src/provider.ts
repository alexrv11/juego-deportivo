export interface ProviderSelection {
  eventId: string;
  market: string;
  odds: string;
  isLive: boolean;
}

export interface ReserveRequest {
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
  reserveId: string;
}

export interface DebitResponse {
  reserveId: string;
  status: "confirmed" | "not_found" | "invalid_state";
}

export interface SettleRequest {
  reserveId: string;
  result: "won" | "lost";
  payout?: string;
}

export interface SettleResponse {
  reserveId: string;
  status: "settled" | "not_found" | "invalid_state";
  balanceAfter?: number;
}

export interface CancelRequest {
  reserveId: string;
}

export interface CancelResponse {
  reserveId: string;
  status: "cancelled" | "not_found" | "invalid_state";
}
