import type { Pool, PoolClient } from "pg";
import type { RiskRepository } from "../../domain/risk/repositories/risk-repository";
import { RiskProfile } from "../../domain/risk/entities/risk-profile";
import { RiskRule } from "../../domain/risk/entities/risk-rule";
import type { Signal } from "../../domain/risk/value-objects/signal";
import type { RiskLevelValue } from "../../domain/risk/value-objects/risk-level";

export class PgRiskRepository implements RiskRepository {
  constructor(private pool: Pool) {}

  async findProfileByPlayerId(playerId: string, client: unknown): Promise<RiskProfile | null> {
    const pg = client as PoolClient;
    const result = await pg.query(
      "SELECT external_id, risk_level, risk_score FROM players WHERE external_id = $1 OR id::text = $1 LIMIT 1",
      [playerId]
    );
    const row = result.rows[0];
    if (!row) return null;

    return RiskProfile.fromPersistence(
      row.external_id,
      row.risk_level,
      parseInt(row.risk_score)
    );
  }

  async saveProfile(profile: RiskProfile, client: unknown): Promise<void> {
    const pg = client as PoolClient;
    await pg.query(
      "UPDATE players SET risk_level = $1, risk_score = $2, updated_at = now() WHERE external_id = $3",
      [profile.level.value, profile.score.value, profile.playerId]
    );
  }

  async findActiveRules(): Promise<RiskRule[]> {
    const result = await this.pool.query(
      "SELECT id, code, name, risk_level, value, is_active FROM risk_rules WHERE is_active = true"
    );
    return result.rows.map(
      (row: any) =>
        new RiskRule(
          row.id,
          row.code,
          row.name,
          row.risk_level as RiskLevelValue,
          parseFloat(row.value),
          row.is_active
        )
    );
  }

  async saveSignals(betId: string, playerId: string, signals: Signal[], client: unknown): Promise<void> {
    const pg = client as PoolClient;
    for (const signal of signals) {
      await pg.query(
        `INSERT INTO risk_signals (bet_id, player_id, signal_code, severity, details)
         VALUES ($1, $2, $3, $4, $5)`,
        [betId, playerId, signal.code, signal.severity, JSON.stringify(signal.details)]
      );
    }
  }
}
