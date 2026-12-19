export type RiskLevelValue = "LOW" | "MEDIUM" | "HIGH" | "BLOCKED";

export class RiskLevel {
  constructor(public readonly value: RiskLevelValue) {}

  get isBlocked(): boolean {
    return this.value === "BLOCKED";
  }

  static fromScore(score: number): RiskLevel {
    if (score >= 80) return RiskLevel.BLOCKED;
    if (score >= 50) return RiskLevel.HIGH;
    if (score >= 20) return RiskLevel.MEDIUM;
    return RiskLevel.LOW;
  }

  static LOW = new RiskLevel("LOW");
  static MEDIUM = new RiskLevel("MEDIUM");
  static HIGH = new RiskLevel("HIGH");
  static BLOCKED = new RiskLevel("BLOCKED");
}
