export class InsufficientFundsError extends Error {
  constructor(
    public readonly playerId: string,
    public readonly requested: number,
    public readonly available: number
  ) {
    super(`Insufficient funds for player ${playerId}: requested ${requested}, available ${available}`);
    this.name = "InsufficientFundsError";
  }
}

export class WalletNotFoundError extends Error {
  constructor(public readonly playerId: string) {
    super(`Wallet not found for player ${playerId}`);
    this.name = "WalletNotFoundError";
  }
}
