export class RiskProfileNotFoundError extends Error {
  constructor(public readonly playerId: string) {
    super(`Risk profile not found for player ${playerId}`);
    this.name = "RiskProfileNotFoundError";
  }
}
