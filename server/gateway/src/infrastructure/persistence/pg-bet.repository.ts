import type { PoolClient } from "pg";
import type { BetRepository } from "../../domain/betting/repositories/bet-repository";
import { Bet } from "../../domain/betting/entities/bet";
import { BetSelection } from "../../domain/betting/entities/bet-selection";
import { ReserveId } from "../../domain/betting/value-objects/reserve-id";
import { BetStatus } from "../../domain/betting/value-objects/bet-status";
import { Odds } from "../../domain/betting/value-objects/odds";
import { Money } from "../../domain/wallet/value-objects/money";

export class PgBetRepository implements BetRepository {
  async findByReserveId(reserveId: string, client: unknown): Promise<Bet | null> {
    const pg = client as PoolClient;
    const result = await pg.query(
      "SELECT * FROM bets WHERE reserve_id = $1",
      [reserveId]
    );
    const row = result.rows[0];
    if (!row) return null;

    const selections = await pg.query(
      "SELECT * FROM bet_selections WHERE bet_id = $1",
      [row.id]
    );

    return new Bet(
      row.id,
      ReserveId.create(row.reserve_id),
      row.player_id,
      Money.create(parseFloat(row.stake), row.currency),
      Money.create(parseFloat(row.potential_payout), row.currency),
      new BetStatus(row.status),
      selections.rows.map(
        (s: any) =>
          new BetSelection(s.id, s.event_id, s.market_name, s.selection_name, Odds.create(parseFloat(s.odds)), s.is_live)
      ),
      row.decision_reason,
      row.created_at
    );
  }

  async save(bet: Bet, client: unknown): Promise<void> {
    const pg = client as PoolClient;
    await pg.query(
      `INSERT INTO bets (id, reserve_id, player_id, stake, potential_payout, currency, status, decision_reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [bet.id, bet.reserveId.value, bet.playerId, bet.stake.amount, bet.potentialPayout.amount, bet.stake.currency, bet.status.value, bet.decisionReason]
    );

    for (const sel of bet.selections) {
      await pg.query(
        `INSERT INTO bet_selections (id, bet_id, event_id, market_name, selection_name, odds, is_live)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [sel.id, bet.id, sel.eventId, sel.marketName, sel.selectionName, sel.odds.value, sel.isLive]
      );
    }
  }

  async update(bet: Bet, client: unknown): Promise<void> {
    const pg = client as PoolClient;
    await pg.query(
      "UPDATE bets SET status = $1, updated_at = now() WHERE id = $2",
      [bet.status.value, bet.id]
    );
  }

  async countRecentByPlayer(playerId: string, sinceMs: number, client: unknown): Promise<number> {
    const pg = client as PoolClient;
    const result = await pg.query(
      "SELECT COUNT(*) FROM bets WHERE player_id = $1 AND created_at > now() - $2::interval AND status != 'rejected'",
      [playerId, `${sinceMs} milliseconds`]
    );
    return parseInt(result.rows[0].count);
  }

  async sumActiveExposureByPlayer(playerId: string, client: unknown): Promise<number> {
    const pg = client as PoolClient;
    const result = await pg.query(
      "SELECT COALESCE(SUM(stake), 0) as total FROM bets WHERE player_id = $1 AND status IN ('reserved', 'debited')",
      [playerId]
    );
    return parseFloat(result.rows[0].total);
  }

  async sumExposureByPlayerAndEvent(playerId: string, client: unknown): Promise<Record<string, number>> {
    const pg = client as PoolClient;
    const result = await pg.query(
      `SELECT bs.event_id, COALESCE(SUM(b.stake), 0) as total
       FROM bets b JOIN bet_selections bs ON b.id = bs.bet_id
       WHERE b.player_id = $1 AND b.status IN ('reserved', 'debited')
       GROUP BY bs.event_id`,
      [playerId]
    );
    const map: Record<string, number> = {};
    for (const row of result.rows) {
      map[row.event_id] = parseFloat(row.total);
    }
    return map;
  }

  async recentStakesByPlayer(playerId: string, limit: number, client: unknown) {
    const pg = client as PoolClient;
    const result = await pg.query(
      `SELECT b.stake, b.created_at, bs.event_id
       FROM bets b LEFT JOIN bet_selections bs ON b.id = bs.bet_id
       WHERE b.player_id = $1 AND b.status != 'rejected'
       ORDER BY b.created_at DESC LIMIT $2`,
      [playerId, limit]
    );
    return result.rows.map((r: any) => ({
      stake: parseFloat(r.stake),
      createdAt: r.created_at,
      eventId: r.event_id,
    }));
  }

  async winLossCountByPlayer(playerId: string, limit: number, client: unknown) {
    const pg = client as PoolClient;
    const result = await pg.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'won') as wins,
         COUNT(*) as total
       FROM (SELECT status FROM bets WHERE player_id = $1 AND status IN ('won', 'lost') ORDER BY created_at DESC LIMIT $2) sub`,
      [playerId, limit]
    );
    return {
      wins: parseInt(result.rows[0].wins),
      total: parseInt(result.rows[0].total),
    };
  }
}
