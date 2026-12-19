export class BetNotFoundError extends Error {
  constructor(public readonly reserveId: string) {
    super(`Bet not found for reserveId: ${reserveId}`);
    this.name = "BetNotFoundError";
  }
}

export class InvalidBetStateError extends Error {
  constructor(
    public readonly reserveId: string,
    public readonly currentStatus: string,
    public readonly operation: string
  ) {
    super(`Cannot ${operation} bet ${reserveId}: current status is ${currentStatus}`);
    this.name = "InvalidBetStateError";
  }
}
