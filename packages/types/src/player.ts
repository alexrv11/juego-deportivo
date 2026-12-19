export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "BLOCKED";

export interface Player {
  id: string;
  externalId: string;
  name: string;
  balance: number;
  riskLevel: RiskLevel;
  riskScore: number;
  createdAt: Date;
  updatedAt: Date;
}
