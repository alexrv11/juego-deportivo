export type BetStatus =
  | "reserved"
  | "debited"
  | "won"
  | "lost"
  | "cancelled"
  | "cashed_out"
  | "rejected";

export interface Bet {
  id: string;
  reserveId: string;
  playerId: string;
  stake: number;
  potentialPayout: number;
  currency: string;
  status: BetStatus;
  decisionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BetSelection {
  id: string;
  betId: string;
  eventId: string;
  marketName: string;
  selectionName: string | null;
  odds: number;
  isLive: boolean;
}
