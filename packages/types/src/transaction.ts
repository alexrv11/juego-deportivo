export type TransactionType =
  | "reserve"
  | "debit"
  | "settle_win"
  | "settle_loss"
  | "cancel"
  | "cashout";

export interface Transaction {
  id: string;
  idempotencyKey: string;
  playerId: string;
  betId: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  createdAt: Date;
}
