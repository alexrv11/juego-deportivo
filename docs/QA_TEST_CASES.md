# QA Test Cases — CashBet Risk Management System

> **Pre-requisite**: Run `make up` and confirm all services are green with `make status`.
> **Reset DB**: Run `pnpm db:reset` to restore seed data between test runs.

Each test indicates where to execute it:

| Tag | App | URL |
|-----|-----|-----|
| **SIMULATOR** | Simulator form | `http://localhost:3003` |
| **QA TESTS** | Simulator > QA Tests tab | `http://localhost:3003/qa` |
| **SPORTS** | Sports app | `http://localhost:3000` |
| **BACKOFFICE** | Backoffice app | `http://localhost:3002` |
| **BROWSER** | Direct URL in browser | `http://localhost:3001/...` |
| **TERMINAL** | Command line | — |

---

## 0. Auto-Fail Conditions (CRITICAL)

These three conditions cause **automatic failure**. Validate first.

### AF-1: No Duplicate Charges

#### Option A — `QA TESTS` (recommended)

| # | Step | Expected |
|---|------|----------|
| 1 | Open `http://localhost:3003/qa` | QA Test Runner loads |
| 2 | Run **AF-1: No Duplicate Charges** | PASSED — sends the same reserveId twice, verifies no double charge |

#### Option B — `SIMULATOR` (manual)

| # | Step | Expected |
|---|------|----------|
| 1 | Open `http://localhost:3003`. Click **Show Advanced Options** | Stake, Odds, Reserve ID fields appear |
| 2 | Set **Player** = `Carlos Mendez (player-001)`, **Operation Type** = `Reserve Only`, **Ops** = `1`. Set **Stake** = `50`, **Odds** = `2.00`. Click **Run Simulation** | RESERVE OK |
| 3 | Click **Replay Last** (next to Reserve ID field) | Reserve ID field fills with the same ID |
| 4 | Click **Run Simulation** again | RESERVE OK — cached response, no duplicate charge |

#### Verify — `BACKOFFICE`

| # | Step | Expected |
|---|------|----------|
| 5 | Open `http://localhost:3002/players/player-001` | Balance deducted only **once** for that reserveId |

---

### AF-2: No Negative Balances

#### `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Player** = `Juan Perez (player-003)`, **Event** = any, **Operation Type** = `Reserve Only`, **Ops** = `1`. Click **Run Simulation** repeatedly until balance is low | Balance decreases with each accepted bet |
| 2 | Continue until one is rejected | Activity log shows RESERVE FAIL |

#### Verify — `BACKOFFICE`

| # | Step | Expected |
|---|------|----------|
| 3 | Open `http://localhost:3002/players/player-003` | Balance >= $0 always |

#### Or — `QA TESTS`

| # | Step | Expected |
|---|------|----------|
| 1 | Run **AF-2: No Negative Balance** | PASSED — sends $501 stake for MEDIUM player (limit $500), rejected |

---

### AF-3: Risk Rule Compliance

#### `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Player** = `Diego Torres (player-005)`, **Operation Type** = `Reserve Only`. Click **Run Simulation** | RESERVE FAIL — player is BLOCKED |
| 2 | Set **Player** = `Ana Garcia (player-004)` (HIGH risk). Run several times | Some bets rejected (MAX_STAKE HIGH = $200) |

#### Verify — `BACKOFFICE`

| # | Step | Expected |
|---|------|----------|
| 3 | Open `http://localhost:3002/signals` | Risk signals logged for each rejected bet |

#### Or — `QA TESTS`

| # | Step | Expected |
|---|------|----------|
| 1 | Run **AF-3: Blocked Player Rejected** | PASSED — BLOCKED player correctly rejected |

---

## 1. Provider Operations

### TC-1.1: Reserve (Happy Path) — `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Player** = `Carlos Mendez (player-001)`, **Event** = `Real Madrid vs Barcelona (evt-001)`, **Operation Type** = `Reserve Only`, **Ops** = `1`. Click **Run Simulation** | RESERVE OK |
| 2 | **BACKOFFICE**: Open `http://localhost:3002/bets` | New bet with status `reserved` |
| 3 | **BACKOFFICE**: Open Players > Carlos Mendez | Balance decreased by stake amount |

### TC-1.2: Full Flow — `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Operation Type** = `Full Flow`, **Ops** = `1`. Click **Run Simulation** | RESERVE OK → DEBIT OK → SETTLE OK (3 entries) |
| 2 | **BACKOFFICE**: Open Bets | Bet status is `won` or `lost` (random) |
| 3 | If won: balance increased by payout. If lost: no refund | — |

### TC-1.3: Reserve + Debit — `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Operation Type** = `Reserve + Debit`, **Ops** = `1`. Click **Run Simulation** | RESERVE OK → DEBIT OK (2 entries) |
| 2 | **BACKOFFICE**: Open Bets | Bet status is `debited` |

### TC-1.4: Cancel (Refund) — `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Operation Type** = `Custom`, **Ops** = `1`. Click **Run Simulation** | RESERVE OK → DEBIT OK → CANCEL OK (3 entries) |
| 2 | **BACKOFFICE**: Open Bets | Bet status is `cancelled` |
| 3 | Player balance restored (stake refunded) | — |

### TC-1.5: Batch Operations — `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Player** = `Maria Lopez (player-002)`, **Event** = `Random`, **Operation Type** = `Full Flow`, **Ops** = `5`, **Delay** = `500`. Click **Run Simulation** | 15 entries (5 x 3 steps). Progress bar to 100% |
| 2 | Results summary shows breakdown by type | Counts correct |
| 3 | **BACKOFFICE**: Open Bets | 5 new bets visible |

### TC-1.6: Out-of-Order Settle — `QA TESTS`

| # | Step | Expected |
|---|------|----------|
| 1 | Run **OP-6: Out-of-Order Settle** | PASSED — reserves then settles directly (skips debit) |

---

## 2. Idempotency (Stripe Pattern) — `QA TESTS`

> These tests require sending the exact same reserveId twice with controlled payloads. Only testable via QA Tests tab.

| # | Test | Expected |
|---|------|----------|
| 1 | Run **IDEM-1: Idempotent Replay** | PASSED — replay returned identical cached response |
| 2 | Run **IDEM-2: Fingerprint Mismatch** | PASSED — same reserveId with different params returns 422 |
| 3 | Run **IDEM-3: Debit Replay** | PASSED — debit sent twice only processes once |

---

## 3. Risk Engine Policies

### TC-3.1: MAX_STAKE per Risk Level — `QA TESTS`

| # | Test | Expected |
|---|------|----------|
| 1 | Run **RISK-1: MAX_STAKE LOW ($1,000)** | PASSED — $1,001 for player-001 rejected |
| 2 | Run **RISK-2: MAX_STAKE MEDIUM ($500)** | PASSED — $501 for player-003 rejected |
| 3 | Run **RISK-3: MAX_STAKE HIGH ($200)** | PASSED — $201 for player-004 rejected |
| 4 | Run **RISK-4: MAX_STAKE Within Limit** | PASSED — $100 for player-001 accepted |

### TC-3.2: LIVE_BET_LIMIT — `QA TESTS` + `SIMULATOR`

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Run **RISK-5: Live Bet Limit** | QA TESTS | PASSED — $501 live bet for LOW rejected (limit $500) |
| 2 | Set **Player** = `Carlos Mendez`, **Event** = `Man City vs Liverpool (evt-002)` (live), **Operation Type** = `Reserve Only`. Run | SIMULATOR | RESERVE OK (random stake under $500) |

### TC-3.3: MAX_PAYOUT — `QA TESTS`

| # | Test | Expected |
|---|------|----------|
| 1 | Run **RISK-6: Max Payout** | PASSED — payout $50,001 for LOW rejected (limit $50,000) |

### TC-3.4: BLOCKED Player — `SIMULATOR` + `QA TESTS`

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Set **Player** = `Diego Torres (player-005)`, **Reserve Only**. Run | SIMULATOR | RESERVE FAIL |
| 2 | Run **AF-3: Blocked Player Rejected** | QA TESTS | PASSED |

### TC-3.5: Signal Recording — `QA TESTS` + `BACKOFFICE`

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Run **RISK-7: Signals Recorded** | QA TESTS | PASSED — signals endpoint returns entries |
| 2 | Open `http://localhost:3002/signals` | BACKOFFICE | Signals visible with code, severity, player name |

### TC-3.6: VELOCITY (Bets per Minute) — `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Player** = `Carlos Mendez (player-001)`, **Event** = `Random`, **Operation Type** = `Reserve Only`, **Ops** = `20`, **Delay** = `0`. Click **Run Simulation** | First 15 accepted, 16th+ rejected with VELOCITY (limit 15/min for LOW) |
| 2 | Check Activity Log | Early = OK, later = FAIL |

### TC-3.7: TOTAL_EXPOSURE — `SIMULATOR`

| # | Step | Expected |
|---|------|----------|
| 1 | Run `pnpm db:reset` first. Set **Player** = `Carlos Mendez (player-001)`, **Reserve Only**, **Ops** = `50`, **Delay** = `0`. Run | Bets accepted until total exposure > $10,000, then TOTAL_EXPOSURE rejection |

---

## 4. Sports App — `SPORTS`

> All tests in this section use `http://localhost:3000`

### TC-4.1: Home Page — Events Grid

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3000` | Events grid loads with 5 seeded events |
| 2 | Events show team names, status badge (upcoming/live), start time | Correctly formatted |
| 3 | Live events have distinct badge (red "LIVE") | Man City vs Liverpool, Inter Miami vs LA Galaxy |
| 4 | Click an event | Navigates to `/match/[id]` |

### TC-4.2: Match Detail & Bet Slip

| # | Step | Expected |
|---|------|----------|
| 1 | Click "Real Madrid vs Barcelona" | Markets shown: Match Winner, Over/Under 2.5, Both Teams Score |
| 2 | Click a selection (e.g., "Real Madrid" at 2.10) | Appears in bet slip |
| 3 | Enter stake = `50` | Potential payout = $105.00 |
| 4 | Select player, click "Place Bet" | Success/rejection feedback shown |
| 5 | **BACKOFFICE**: Open Bets | Same bet visible with matching reserve ID |

### TC-4.3: Account Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3000/account` | Player selector visible |
| 2 | Select "Carlos Mendez" | Balance displayed (e.g., $5,000.00) |
| 3 | Bet history table | Status, stake, payout, date columns |

### TC-4.4: Event Filters

| # | Check | Expected |
|---|-------|----------|
| 1 | Filter by "live" | 2 events: Man City vs Liverpool, Inter Miami vs LA Galaxy |
| 2 | Filter by "upcoming" | 3 events |
| 3 | Clear filter | All 5 events |

---

## 5. Backoffice App — `BACKOFFICE`

> All tests in this section use `http://localhost:3002`

### TC-5.1: Dashboard

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002` | Dashboard with KPI cards |
| 2 | KPI cards: total bets, total players (5), active alerts, total volume | Correct numbers |
| 3 | Recent bets table | Latest bets with status badges |
| 4 | Recent alerts/signals | Latest risk signals |

### TC-5.2: Players Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/players` | 5 seeded players listed |
| 2 | Columns: Name, External ID, Balance, Risk Level, Risk Score | All populated |
| 3 | Risk level badges color-coded (LOW=green, MEDIUM=yellow, HIGH=red, BLOCKED=dark) | — |
| 4 | Click a player | Navigates to player detail |

### TC-5.3: Player Detail

| # | Check | Expected |
|---|-------|----------|
| 1 | Name, external_id, balance, risk level badge, risk score | All visible |
| 2 | "Recent Bets" section | Bets for this player only |
| 3 | "Risk Signals" section | Signals or "No risk signals recorded." |

### TC-5.4: Bets Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/bets` | All bets listed |
| 2 | Columns: Reserve ID, Player, Stake, Payout, Status, Date | Correct |
| 3 | Status badges: reserved (blue), debited (yellow), won (green), lost (red), cancelled (gray) | Color-coded |

### TC-5.5: Rules Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/rules` | Rules grouped by policy code |
| 2 | 20 rules with columns: Code, Name, Risk Level, Value, Active | — |
| 3 | Verify: MAX_STAKE LOW=$1,000, MEDIUM=$500, HIGH=$200 | Matches seed data |

### TC-5.6: Signals Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/signals` | Signals listed (may be empty on fresh DB) |
| 2 | After triggering rejections via Simulator or QA Tests | Signals appear with code, severity, player, details |

### TC-5.7: Sidebar Navigation

| # | Check | Expected |
|---|-------|----------|
| 1 | Links: Dashboard, Players, Bets, Risk Rules, Signals | All visible |
| 2 | Clicking each navigates correctly | — |
| 3 | Active link highlighted | — |

---

## 6. Simulator App — `SIMULATOR`

> All tests in this section use `http://localhost:3003`

### TC-6.1: Configuration Form

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3003` | Simulator tab active |
| 2 | Form fields: Gateway URL, Source Name, Player dropdown, Event dropdown, Operation Type (4 radio buttons), Number of Operations, Delay | All visible |
| 3 | Player dropdown: `Carlos Mendez (player-001)`, `Maria Lopez (player-002)`, etc. | Names with IDs |
| 4 | Event dropdown: `Random`, `Real Madrid vs Barcelona (evt-001)`, etc. | Names with IDs |
| 5 | Click **Show Advanced Options** | Stake, Odds, Reserve ID fields + Replay Last button |

### TC-6.2: Single Operation

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Player** = `Carlos Mendez`, **Event** = any, **Operation Type** = `Reserve Only`, **Ops** = `1`. Click **Run Simulation** | 1 entry in activity log: RESERVE OK/FAIL + response time |
| 2 | Results summary: Total Ops = 1, Successful/Failed count, Avg Response time | Correct |

### TC-6.3: Batch Operations

| # | Step | Expected |
|---|------|----------|
| 1 | Set **Player** = `Maria Lopez`, **Event** = `Random`, **Operation Type** = `Full Flow`, **Ops** = `10`, **Delay** = `200`. Run | 30 entries (10 x 3 steps). Progress bar to 100% |
| 2 | Results summary breakdown by type | Totals match |
| 3 | Click **Clear** | Log cleared, status back to idle |

### TC-6.4: QA Tests Tab

| # | Step | Expected |
|---|------|----------|
| 1 | Click **QA Tests** in header | QA Test Runner loads |
| 2 | 4 groups: Auto-Fail (3), Provider Operations (7), Idempotency (3), Risk Engine (8) | 18 total tests |
| 3 | Click **Run All** | All tests run sequentially. Green checks / red X for each |
| 4 | Click **Play** on individual test | Only that test runs |
| 5 | Click **Run** on group header | All tests in group run |
| 6 | Click **Reset** | All states cleared |

---

## 7. Cross-App Data Consistency

### TC-7.1: Bet in Sports → Visible in Backoffice

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Click an event, select a market, enter stake, place bet | SPORTS | Bet accepted |
| 2 | Open `http://localhost:3002/bets` | BACKOFFICE | Same bet with matching reserve ID, stake, status |
| 3 | Open Dashboard | BACKOFFICE | Bet count incremented |

### TC-7.2: Simulation → Visible in Backoffice

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Run `Full Flow` with **Ops** = `5` for `Maria Lopez (player-002)` | SIMULATOR | 5 bets generated |
| 2 | Open Dashboard | BACKOFFICE | KPIs updated (total bets, volume) |
| 3 | Open Players > Maria Lopez | BACKOFFICE | Balance changed, bets visible |
| 4 | If any rejected, check Signals | BACKOFFICE | Risk signals visible |

### TC-7.3: Balance Consistency

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Note Carlos Mendez balance | SPORTS (`/account`) | e.g., $5,000.00 |
| 2 | Note same balance | BACKOFFICE (`/players`) | Same value |
| 3 | Place a bet for Carlos Mendez (Reserve Only, 1 op) | SIMULATOR | Balance changes |
| 4 | Refresh both pages | SPORTS + BACKOFFICE | Both show identical updated balance |

---

## 8. Transactions Ledger (Audit Trail)

### TC-8.1: Ledger Endpoint — `QA TESTS` + `BROWSER`

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Run **RISK-8: Transactions Ledger** | QA TESTS | PASSED — "Transactions ledger has N entries" |
| 2 | Open `http://localhost:3001/api/transactions` | BROWSER | JSON array: idempotencyKey, type, amount, balanceAfter, createdAt |

### TC-8.2: Full Lifecycle — `SIMULATOR` + `BROWSER`

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Set **Player** = `Carlos Mendez`, **Operation Type** = `Full Flow`, **Ops** = `1`. Run | SIMULATOR | RESERVE OK → DEBIT OK → SETTLE OK |
| 2 | Open `http://localhost:3001/api/transactions` | BROWSER | `reserve` (-stake), `settle_win` (+payout) or `settle_loss` (0) |
| 3 | `balanceAfter` on each entry matches actual balance | — | Consistent audit trail |

### TC-8.3: Cancel — `SIMULATOR` + `BROWSER`

| # | Step | Where | Expected |
|---|------|-------|----------|
| 1 | Set **Operation Type** = `Custom`, **Ops** = `1`. Run | SIMULATOR | RESERVE OK → DEBIT OK → CANCEL OK |
| 2 | Open `http://localhost:3001/api/transactions` | BROWSER | `reserve` (-stake), `cancel` (+stake) |
| 3 | Net effect: balance fully restored | — | `balanceAfter` on cancel = before reserve |

---

## 9. Infrastructure — `TERMINAL`

### TC-9.1: Health Check

| # | Step | Expected |
|---|------|----------|
| 1 | **QA TESTS**: Run **OP-7: Health Check** | PASSED |
| 2 | **BROWSER**: Open `http://localhost:3001/health` | 200 OK |

### TC-9.2: Docker Services

| # | Step | Expected |
|---|------|----------|
| 1 | Run `make status` | All services green |
| 2 | Run `docker ps` | 5 containers: cashbet-postgres, cashbet-gateway, cashbet-sports, cashbet-backoffice, cashbet-simulator |
| 3 | Run `docker logs cashbet-db-init` | "Seed completed successfully" |

### TC-9.3: Database Reset & Re-seed

| # | Step | Expected |
|---|------|----------|
| 1 | Run `pnpm db:reset` | "Database reset", "migrations applied", "Seed completed" |
| 2 | **BACKOFFICE**: Open Players | 5 players with original balances |
| 3 | **BACKOFFICE**: Open Bets | Empty (no bets after reset) |

---

## 10. Visual & UX Checklist

| # | Check | Where | Expected |
|---|-------|-------|----------|
| 1 | Dark theme (#0B1426 background) | ALL APPS | Consistent CASHBET branding |
| 2 | Montserrat font loads | ALL APPS | Check via DevTools > Computed styles |
| 3 | Tailwind CSS styles applied | ALL APPS | Cards, badges, tables styled (not unstyled HTML) |
| 4 | Responsive layout (375px viewport) | ALL APPS | No horizontal scroll, elements stack |
| 5 | Lucide icons render | ALL APPS | Icons in sidebar, buttons, badges |
| 6 | No console errors | ALL APPS | Clean console (no red errors) |
| 7 | Nav tabs: "Simulator" and "QA Tests" | SIMULATOR | Both tabs functional |

---

## Quick Reference — Seed Data

**Players:**

| External ID | Name | Balance | Risk Level | Risk Score |
|-------------|------|---------|-----------|------------|
| player-001 | Carlos Mendez | $5,000 | LOW | 0 |
| player-002 | Maria Lopez | $12,000 | LOW | 5 |
| player-003 | Juan Perez | $800 | MEDIUM | 25 |
| player-004 | Ana Garcia | $25,000 | HIGH | 55 |
| player-005 | Diego Torres | $100 | BLOCKED | 90 |

**Risk Rule Limits:**

| Policy | LOW | MEDIUM | HIGH |
|--------|-----|--------|------|
| MAX_STAKE | $1,000 | $500 | $200 |
| MAX_PAYOUT | $50,000 | $20,000 | $5,000 |
| MAX_BETS_PER_MINUTE | 15 | 10 | 5 |
| MAX_TOTAL_EXPOSURE | $10,000 | $5,000 | $2,000 |
| MAX_EXPOSURE_PER_EVENT | $5,000 | $2,000 | $500 |
| MAX_LIVE_STAKE | $500 | $200 | $50 |

**Events:**

| External ID | Name | Status |
|-------------|------|--------|
| evt-001 | Real Madrid vs Barcelona | upcoming |
| evt-002 | Man City vs Liverpool | **live** |
| evt-003 | Bayern Munich vs PSG | upcoming |
| evt-004 | Boca Juniors vs River Plate | upcoming |
| evt-005 | Inter Miami vs LA Galaxy | **live** |

**Simulator Operation Types:**

| Type | Steps Executed |
|------|---------------|
| Full Flow | reserve → debit → settle (win/loss random) |
| Reserve Only | reserve |
| Reserve + Debit | reserve → debit |
| Custom | reserve → debit → cancel |

**Make Commands:**

| Command | Description |
|---------|-------------|
| `make up` | Build and start all Docker services |
| `make down` | Stop all services |
| `make restart` | Down + rebuild + up |
| `make rebuild` | Rebuild from scratch (no cache) |
| `make status` | Check service health |
| `make logs` | Tail container logs |
| `make clean` | Nuke volumes + rebuild (resets DB) |
| `make dev:sports` | Run sports locally with hot-reload |
| `make dev:backoffice` | Run backoffice locally with hot-reload |
| `make dev:simulator` | Run simulator locally with hot-reload |
| `make dev:gateway` | Run gateway locally with hot-reload |
