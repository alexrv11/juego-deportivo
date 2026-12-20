import { pool } from "./client";

async function seed() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Create idempotency_keys table (Stripe-style claim/complete)
    // PK: (user_id, key) — scoped per player (owner of the operation)
    // source: which provider/partner originated the request
    await client.query(`
      CREATE TABLE IF NOT EXISTS idempotency_keys (
        user_id VARCHAR(50) NOT NULL,
        idempotency_key VARCHAR(200) NOT NULL,
        source VARCHAR(50) NOT NULL,
        fingerprint VARCHAR(64) NOT NULL,
        status VARCHAR(12) NOT NULL DEFAULT 'in_progress',
        locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        response_code SMALLINT,
        response_body JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '24 hours',
        PRIMARY KEY (user_id, idempotency_key),
        CONSTRAINT status_values CHECK (status IN ('in_progress', 'completed', 'failed'))
      )
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_idempotency_expires
        ON idempotency_keys (expires_at)
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_idempotency_source
        ON idempotency_keys (source)
    `);

    // Players with varying risk profiles
    await client.query(`
      INSERT INTO players (id, external_id, name, balance, risk_level, risk_score) VALUES
        ('a1b2c3d4-0001-4000-8000-000000000001', 'player-001', 'Carlos Mendez', 5000.00, 'LOW', 0),
        ('a1b2c3d4-0002-4000-8000-000000000002', 'player-002', 'Maria Lopez', 12000.00, 'LOW', 5),
        ('a1b2c3d4-0003-4000-8000-000000000003', 'player-003', 'Juan Perez', 800.00, 'MEDIUM', 25),
        ('a1b2c3d4-0004-4000-8000-000000000004', 'player-004', 'Ana Garcia', 25000.00, 'HIGH', 55),
        ('a1b2c3d4-0005-4000-8000-000000000005', 'player-005', 'Diego Torres', 100.00, 'BLOCKED', 90)
      ON CONFLICT (external_id) DO NOTHING
    `);

    // Sport events
    await client.query(`
      INSERT INTO events (id, external_id, name, home_team, away_team, status, start_time) VALUES
        ('e1e2e3e4-0001-4000-8000-000000000001', 'evt-001', 'Real Madrid vs Barcelona', 'Real Madrid', 'Barcelona', 'upcoming', now() + interval '2 hours'),
        ('e1e2e3e4-0002-4000-8000-000000000002', 'evt-002', 'Manchester City vs Liverpool', 'Manchester City', 'Liverpool', 'live', now() - interval '30 minutes'),
        ('e1e2e3e4-0003-4000-8000-000000000003', 'evt-003', 'Bayern Munich vs PSG', 'Bayern Munich', 'PSG', 'upcoming', now() + interval '1 day'),
        ('e1e2e3e4-0004-4000-8000-000000000004', 'evt-004', 'Boca Juniors vs River Plate', 'Boca Juniors', 'River Plate', 'upcoming', now() + interval '5 hours'),
        ('e1e2e3e4-0005-4000-8000-000000000005', 'evt-005', 'Inter Miami vs LA Galaxy', 'Inter Miami', 'LA Galaxy', 'live', now() - interval '15 minutes')
      ON CONFLICT (external_id) DO NOTHING
    `);

    // Markets for each event
    await client.query(`
      INSERT INTO markets (id, event_id, name, status) VALUES
        ('a1a2a3a4-0001-4000-8000-000000000001', 'e1e2e3e4-0001-4000-8000-000000000001', 'Match Winner', 'open'),
        ('a1a2a3a4-0002-4000-8000-000000000002', 'e1e2e3e4-0001-4000-8000-000000000001', 'Over/Under 2.5', 'open'),
        ('a1a2a3a4-0003-4000-8000-000000000003', 'e1e2e3e4-0001-4000-8000-000000000001', 'Both Teams Score', 'open'),
        ('a1a2a3a4-0004-4000-8000-000000000004', 'e1e2e3e4-0002-4000-8000-000000000002', 'Match Winner', 'open'),
        ('a1a2a3a4-0005-4000-8000-000000000005', 'e1e2e3e4-0002-4000-8000-000000000002', 'Over/Under 2.5', 'open'),
        ('a1a2a3a4-0006-4000-8000-000000000006', 'e1e2e3e4-0003-4000-8000-000000000003', 'Match Winner', 'open'),
        ('a1a2a3a4-0007-4000-8000-000000000007', 'e1e2e3e4-0004-4000-8000-000000000004', 'Match Winner', 'open'),
        ('a1a2a3a4-0008-4000-8000-000000000008', 'e1e2e3e4-0005-4000-8000-000000000005', 'Match Winner', 'open'),
        ('a1a2a3a4-0009-4000-8000-000000000009', 'e1e2e3e4-0005-4000-8000-000000000005', 'Over/Under 2.5', 'open')
      ON CONFLICT DO NOTHING
    `);

    // Selections (odds)
    await client.query(`
      INSERT INTO selections (id, market_id, name, odds, is_live, result) VALUES
        -- Real Madrid vs Barcelona: Match Winner
        ('b1000001-0001-4000-8000-000000000001', 'a1a2a3a4-0001-4000-8000-000000000001', 'Real Madrid', 2.10, false, null),
        ('b1000001-0002-4000-8000-000000000002', 'a1a2a3a4-0001-4000-8000-000000000001', 'Draw', 3.40, false, null),
        ('b1000001-0003-4000-8000-000000000003', 'a1a2a3a4-0001-4000-8000-000000000001', 'Barcelona', 3.20, false, null),
        -- Real Madrid vs Barcelona: Over/Under 2.5
        ('b1000001-0004-4000-8000-000000000004', 'a1a2a3a4-0002-4000-8000-000000000002', 'Over 2.5', 1.85, false, null),
        ('b1000001-0005-4000-8000-000000000005', 'a1a2a3a4-0002-4000-8000-000000000002', 'Under 2.5', 1.95, false, null),
        -- Real Madrid vs Barcelona: Both Teams Score
        ('b1000001-0006-4000-8000-000000000006', 'a1a2a3a4-0003-4000-8000-000000000003', 'Yes', 1.75, false, null),
        ('b1000001-0007-4000-8000-000000000007', 'a1a2a3a4-0003-4000-8000-000000000003', 'No', 2.05, false, null),
        -- Man City vs Liverpool: Match Winner (live)
        ('b1000001-0008-4000-8000-000000000008', 'a1a2a3a4-0004-4000-8000-000000000004', 'Manchester City', 1.90, true, null),
        ('b1000001-0009-4000-8000-000000000009', 'a1a2a3a4-0004-4000-8000-000000000004', 'Draw', 3.60, true, null),
        ('b1000001-0010-4000-8000-000000000010', 'a1a2a3a4-0004-4000-8000-000000000004', 'Liverpool', 4.00, true, null),
        -- Man City vs Liverpool: Over/Under 2.5 (live)
        ('b1000001-0011-4000-8000-000000000011', 'a1a2a3a4-0005-4000-8000-000000000005', 'Over 2.5', 1.60, true, null),
        ('b1000001-0012-4000-8000-000000000012', 'a1a2a3a4-0005-4000-8000-000000000005', 'Under 2.5', 2.30, true, null),
        -- Bayern vs PSG: Match Winner
        ('b1000001-0013-4000-8000-000000000013', 'a1a2a3a4-0006-4000-8000-000000000006', 'Bayern Munich', 1.80, false, null),
        ('b1000001-0014-4000-8000-000000000014', 'a1a2a3a4-0006-4000-8000-000000000006', 'Draw', 3.80, false, null),
        ('b1000001-0015-4000-8000-000000000015', 'a1a2a3a4-0006-4000-8000-000000000006', 'PSG', 4.20, false, null),
        -- Boca vs River: Match Winner
        ('b1000001-0016-4000-8000-000000000016', 'a1a2a3a4-0007-4000-8000-000000000007', 'Boca Juniors', 2.50, false, null),
        ('b1000001-0017-4000-8000-000000000017', 'a1a2a3a4-0007-4000-8000-000000000007', 'Draw', 3.10, false, null),
        ('b1000001-0018-4000-8000-000000000018', 'a1a2a3a4-0007-4000-8000-000000000007', 'River Plate', 2.80, false, null),
        -- Inter Miami vs LA Galaxy: Match Winner (live)
        ('b1000001-0019-4000-8000-000000000019', 'a1a2a3a4-0008-4000-8000-000000000008', 'Inter Miami', 1.70, true, null),
        ('b1000001-0020-4000-8000-000000000020', 'a1a2a3a4-0008-4000-8000-000000000008', 'Draw', 3.90, true, null),
        ('b1000001-0021-4000-8000-000000000021', 'a1a2a3a4-0008-4000-8000-000000000008', 'LA Galaxy', 4.50, true, null),
        -- Inter Miami vs LA Galaxy: Over/Under 2.5 (live)
        ('b1000001-0022-4000-8000-000000000022', 'a1a2a3a4-0009-4000-8000-000000000009', 'Over 2.5', 1.55, true, null),
        ('b1000001-0023-4000-8000-000000000023', 'a1a2a3a4-0009-4000-8000-000000000009', 'Under 2.5', 2.40, true, null)
      ON CONFLICT DO NOTHING
    `);

    // Risk rules — codes MUST match gateway policy lookups:
    // MAX_STAKE, MAX_PAYOUT, MAX_BETS_PER_MINUTE, MAX_TOTAL_EXPOSURE,
    // MAX_EXPOSURE_PER_EVENT, MAX_LIVE_STAKE
    await client.query(`
      INSERT INTO risk_rules (id, code, name, description, risk_level, value, is_active) VALUES
        -- MaxStakePolicy → MAX_STAKE
        ('c1c2c3c4-0001-4000-8000-000000000001', 'MAX_STAKE', 'Max Stake LOW', 'Max single bet stake for LOW risk', 'LOW', 1000.00, true),
        ('c1c2c3c4-0002-4000-8000-000000000002', 'MAX_STAKE', 'Max Stake MEDIUM', 'Max single bet stake for MEDIUM risk', 'MEDIUM', 500.00, true),
        ('c1c2c3c4-0003-4000-8000-000000000003', 'MAX_STAKE', 'Max Stake HIGH', 'Max single bet stake for HIGH risk', 'HIGH', 200.00, true),
        -- MaxPayoutPolicy → MAX_PAYOUT
        ('c1c2c3c4-0004-4000-8000-000000000004', 'MAX_PAYOUT', 'Max Payout LOW', 'Max potential payout for LOW risk', 'LOW', 50000.00, true),
        ('c1c2c3c4-0005-4000-8000-000000000005', 'MAX_PAYOUT', 'Max Payout MEDIUM', 'Max potential payout for MEDIUM risk', 'MEDIUM', 20000.00, true),
        ('c1c2c3c4-0006-4000-8000-000000000006', 'MAX_PAYOUT', 'Max Payout HIGH', 'Max potential payout for HIGH risk', 'HIGH', 5000.00, true),
        -- VelocityPolicy → MAX_BETS_PER_MINUTE
        ('c1c2c3c4-0007-4000-8000-000000000007', 'MAX_BETS_PER_MINUTE', 'Velocity LOW', 'Max bets per minute for LOW risk', 'LOW', 15, true),
        ('c1c2c3c4-0008-4000-8000-000000000008', 'MAX_BETS_PER_MINUTE', 'Velocity MEDIUM', 'Max bets per minute for MEDIUM risk', 'MEDIUM', 10, true),
        ('c1c2c3c4-0009-4000-8000-000000000009', 'MAX_BETS_PER_MINUTE', 'Velocity HIGH', 'Max bets per minute for HIGH risk', 'HIGH', 5, true),
        -- TotalExposurePolicy → MAX_TOTAL_EXPOSURE
        ('c1c2c3c4-0010-4000-8000-000000000010', 'MAX_TOTAL_EXPOSURE', 'Total Exposure LOW', 'Max total active exposure for LOW', 'LOW', 10000.00, true),
        ('c1c2c3c4-0011-4000-8000-000000000011', 'MAX_TOTAL_EXPOSURE', 'Total Exposure MEDIUM', 'Max total active exposure for MEDIUM', 'MEDIUM', 5000.00, true),
        ('c1c2c3c4-0012-4000-8000-000000000012', 'MAX_TOTAL_EXPOSURE', 'Total Exposure HIGH', 'Max total active exposure for HIGH', 'HIGH', 2000.00, true),
        -- EventConcentrationPolicy → MAX_EXPOSURE_PER_EVENT
        ('c1c2c3c4-0013-4000-8000-000000000013', 'MAX_EXPOSURE_PER_EVENT', 'Event Concentration LOW', 'Max exposure on single event for LOW', 'LOW', 5000.00, true),
        ('c1c2c3c4-0014-4000-8000-000000000014', 'MAX_EXPOSURE_PER_EVENT', 'Event Concentration MEDIUM', 'Max exposure on single event for MEDIUM', 'MEDIUM', 2000.00, true),
        ('c1c2c3c4-0015-4000-8000-000000000015', 'MAX_EXPOSURE_PER_EVENT', 'Event Concentration HIGH', 'Max exposure on single event for HIGH', 'HIGH', 500.00, true),
        -- LiveBetLimitPolicy → MAX_LIVE_STAKE
        ('c1c2c3c4-0016-4000-8000-000000000016', 'MAX_LIVE_STAKE', 'Live Stake LOW', 'Max stake on live bets for LOW', 'LOW', 500.00, true),
        ('c1c2c3c4-0017-4000-8000-000000000017', 'MAX_LIVE_STAKE', 'Live Stake MEDIUM', 'Max stake on live bets for MEDIUM', 'MEDIUM', 200.00, true),
        ('c1c2c3c4-0018-4000-8000-000000000018', 'MAX_LIVE_STAKE', 'Live Stake HIGH', 'Max stake on live bets for HIGH', 'HIGH', 50.00, true),
        -- StakeEscalationPolicy (warning only, not looked up by code in rules)
        ('c1c2c3c4-0019-4000-8000-000000000019', 'STAKE_ESCALATION', 'Stake Escalation', 'Stake escalation multiplier trigger', 'LOW', 3.0, true),
        -- WinRateAnomalyPolicy (warning only, not looked up by code in rules)
        ('c1c2c3c4-0020-4000-8000-000000000020', 'WIN_RATE_ANOMALY', 'Win Rate Anomaly', 'Win rate percentage anomaly threshold', 'LOW', 70, true)
      ON CONFLICT ON CONSTRAINT uq_risk_rules_code_level DO NOTHING
    `);

    await client.query("COMMIT");
    console.log("Seed completed successfully");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Seed failed:", error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
