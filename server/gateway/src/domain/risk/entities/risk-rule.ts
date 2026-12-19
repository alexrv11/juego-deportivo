import { Entity } from "../../shared/entity";
import type { RiskLevelValue } from "../value-objects/risk-level";

export class RiskRule extends Entity<string> {
  constructor(
    id: string,
    public readonly code: string,
    public readonly name: string,
    public readonly riskLevel: RiskLevelValue,
    public readonly value: number,
    public readonly isActive: boolean
  ) {
    super(id);
  }

  matches(ruleCode: string, level: RiskLevelValue): boolean {
    return this.code === ruleCode && this.riskLevel === level && this.isActive;
  }
}
