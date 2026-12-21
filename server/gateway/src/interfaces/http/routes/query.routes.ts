import type { FastifyInstance } from "fastify";
import type { Pool } from "pg";
import { calculateCashOutAmount } from "../../../application/commands/cashout-bet.command";

export function queryRoutes(pool: Pool) {
  return async function (app: FastifyInstance) {
    // GET /events — list events with market counts
    app.get("/events", async () => {
      const { rows } = await pool.query(`
        SELECT
          e.id,
          e.external_id AS "externalId",
          e.name,
          e.home_team AS "homeTeam",
          e.away_team AS "awayTeam",
          e.status,
          e.start_time AS "startTime",
          (SELECT count(*) FROM markets m WHERE m.event_id = e.id)::int AS "marketCount"
        FROM events e
        ORDER BY e.start_time ASC
      `);
      return rows;
    });

    // GET /events/:id — single event with markets + selections
    app.get("/events/:id", async (request, reply) => {
      const { id } = request.params as { id: string };

      // Look up by external_id or uuid
      const { rows: eventRows } = await pool.query(
        `SELECT
          e.id,
          e.external_id AS "externalId",
          e.name,
          e.home_team AS "homeTeam",
          e.away_team AS "awayTeam",
          e.status,
          e.start_time AS "startTime"
        FROM events e
        WHERE e.external_id = $1 OR e.id::text = $1
        LIMIT 1`,
        [id],
      );

      if (eventRows.length === 0) {
        return reply.status(404).send({ error: "Event not found" });
      }

      const event = eventRows[0];

      const { rows: markets } = await pool.query(
        `SELECT
          m.id,
          m.name,
          m.status,
          json_agg(
            json_build_object(
              'id', s.id,
              'name', s.name,
              'odds', s.odds,
              'isLive', s.is_live
            ) ORDER BY s.name
          ) AS selections
        FROM markets m
        LEFT JOIN selections s ON s.market_id = m.id
        WHERE m.event_id = $1
        GROUP BY m.id, m.name, m.status
        ORDER BY m.name`,
        [event.id],
      );

      return { ...event, markets };
    });

    // GET /players — list all players
    app.get("/players", async () => {
      const { rows } = await pool.query(`
        SELECT
          id,
          external_id AS "externalId",
          name,
          balance,
          risk_level AS "riskLevel",
          risk_score AS "riskScore",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM players
        ORDER BY name
      `);
      return rows;
    });

    // GET /players/:id — single player with recent bets
    app.get("/players/:id", async (request, reply) => {
      const { id } = request.params as { id: string };

      const { rows: playerRows } = await pool.query(
        `SELECT
          id,
          external_id AS "externalId",
          name,
          balance,
          risk_level AS "riskLevel",
          risk_score AS "riskScore",
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM players
        WHERE external_id = $1 OR id::text = $1
        LIMIT 1`,
        [id],
      );

      if (playerRows.length === 0) {
        return reply.status(404).send({ error: "Player not found" });
      }

      const player = playerRows[0];

      const { rows: betsRaw } = await pool.query(
        `SELECT
          b.id,
          b.reserve_id AS "reserveId",
          b.stake,
          b.potential_payout AS "potentialPayout",
          b.currency,
          b.status,
          b.decision_reason AS "decisionReason",
          b.created_at AS "createdAt"
        FROM bets b
        WHERE b.player_id = $1
        ORDER BY b.created_at DESC
        LIMIT 20`,
        [player.id],
      );

      const bets = betsRaw.map((b: Record<string, unknown>) => ({
        ...b,
        cashOutAmount: (b.status === "reserved" || b.status === "debited")
          ? calculateCashOutAmount(parseFloat(b.stake as string), parseFloat(b.potentialPayout as string))
          : null,
      }));

      const { rows: signals } = await pool.query(
        `SELECT
          rs.id,
          rs.signal_code AS "signalCode",
          rs.severity,
          rs.details,
          rs.created_at AS "createdAt"
        FROM risk_signals rs
        WHERE rs.player_id = $1
        ORDER BY rs.created_at DESC
        LIMIT 20`,
        [player.id],
      );

      return { ...player, bets, signals };
    });

    // GET /bets — list all bets with player name
    app.get("/bets", async () => {
      const { rows } = await pool.query(`
        SELECT
          b.id,
          b.reserve_id AS "reserveId",
          p.name AS "playerName",
          p.external_id AS "playerExternalId",
          b.stake,
          b.potential_payout AS "potentialPayout",
          b.currency,
          b.status,
          b.decision_reason AS "decisionReason",
          b.created_at AS "createdAt",
          (
            SELECT json_agg(json_build_object(
              'eventId', bs.event_id,
              'marketName', bs.market_name,
              'selectionName', bs.selection_name,
              'odds', bs.odds,
              'isLive', bs.is_live
            ))
            FROM bet_selections bs
            WHERE bs.bet_id = b.id
          ) AS selections
        FROM bets b
        LEFT JOIN players p ON p.id = b.player_id
        ORDER BY b.created_at DESC
        LIMIT 50
      `);
      return rows;
    });

    // GET /rules — list all risk rules
    app.get("/rules", async () => {
      const { rows } = await pool.query(`
        SELECT
          id,
          code,
          name,
          description,
          risk_level AS "riskLevel",
          value,
          is_active AS "isActive",
          updated_at AS "updatedAt"
        FROM risk_rules
        ORDER BY code, risk_level
      `);
      return rows;
    });

    // GET /signals — list recent risk signals
    app.get("/signals", async () => {
      const { rows } = await pool.query(`
        SELECT
          rs.id,
          rs.signal_code AS "signalCode",
          rs.severity,
          rs.details,
          rs.created_at AS "createdAt",
          p.name AS "playerName",
          p.external_id AS "playerExternalId",
          b.reserve_id AS "betReserveId"
        FROM risk_signals rs
        LEFT JOIN players p ON p.id = rs.player_id
        LEFT JOIN bets b ON b.id = rs.bet_id
        ORDER BY rs.created_at DESC
        LIMIT 50
      `);
      return rows;
    });

    // GET /transactions — append-only ledger
    app.get("/transactions", async () => {
      const { rows } = await pool.query(`
        SELECT
          t.id,
          t.idempotency_key AS "idempotencyKey",
          t.type,
          t.amount,
          t.balance_after AS "balanceAfter",
          t.created_at AS "createdAt",
          p.name AS "playerName",
          p.external_id AS "playerExternalId",
          b.reserve_id AS "betReserveId"
        FROM transactions t
        LEFT JOIN players p ON p.id = t.player_id
        LEFT JOIN bets b ON b.id = t.bet_id
        ORDER BY t.created_at DESC
        LIMIT 100
      `);
      return rows;
    });

    // GET /dashboard — aggregated KPIs
    app.get("/dashboard", async () => {
      const [playersRes, betsRes, volumeRes, alertsRes] = await Promise.all([
        pool.query(`SELECT count(*)::int AS total FROM players`),
        pool.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE status IN ('reserved','debited'))::int AS active FROM bets`),
        pool.query(`SELECT coalesce(sum(stake::numeric), 0)::text AS volume FROM bets`),
        pool.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE severity = 'critical')::int AS critical FROM risk_signals`),
      ]);

      return {
        totalPlayers: playersRes.rows[0].total,
        totalBets: betsRes.rows[0].total,
        activeBets: betsRes.rows[0].active,
        totalVolume: volumeRes.rows[0].volume,
        totalAlerts: alertsRes.rows[0].total,
        criticalAlerts: alertsRes.rows[0].critical,
      };
    });
  };
}
