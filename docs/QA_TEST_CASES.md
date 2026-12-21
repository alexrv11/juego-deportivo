# QA Test Cases — Gannar Risk Management System

Manual validation checklist organized by auto-fail conditions, provider operations, risk engine, UI, and cross-app consistency.

> **Pre-requisite**: Run `pnpm up` and confirm all 5 services are green with `pnpm status`.
> **Reset DB**: Run `pnpm db:reset` to restore seed data between test runs.
> **Automated QA**: Many of these tests can also be run from the Simulator > QA Tests tab (`http://localhost:3003/qa`).

---

## 0. Auto-Fail Conditions (CRITICAL)

These three conditions cause **automatic failure** of the technical test. Validate first.

### AF-1: No Duplicate Charges

**Option A — Manual (Simulator form):**

| # | Step | Expected |
|---|------|----------|
| 1 | Open Simulator (`http://localhost:3003`). Click **Show Advanced Options** | Advanced fields appear: Stake, Odds, Reserve ID |
| 2 | Set: **Player** = `Carlos Mendez (player-001)`, **Operation Type** = `Reserve Only`, **Ops** = `1`. In Advanced, set **Stake** = `50`, **Odds** = `2.00`. Click **Run Simulation** | Activity log: RESERVE OK |
| 3 | Click **Replay Last** next to the Reserve ID field (this copies the previous reserveId) | Reserve ID field fills with the same ID used in step 2 |
| 4 | Click **Run Simulation** again (same reserveId, same payload) | Activity log: RESERVE OK — idempotent cached response, no duplicate charge |
| 5 | Check Backoffice > Players > Carlos Mendez (`http://localhost:3002/players/player-001`) | Balance deducted only **once** for that reserveId |

**Option B — Automated (QA Tests tab):**

| # | Step | Expected |
|---|------|----------|
| 1 | Open Simulator > **QA Tests** tab (`http://localhost:3003/qa`) | QA Test Runner loads |
| 2 | Run **AF-1: No Duplicate Charges** | PASSED: "Idempotent replay returned cached response — no duplicate charge" |

### AF-2: No Negative Balances

| # | Step | Expected |
|---|------|----------|
| 1 | Note `Juan Perez` (player-003) balance in Backoffice > Players: should be $800 | — |
| 2 | Open Simulator. Set: **Player** = `Juan Perez (player-003)`, **Event** = `Real Madrid vs Barcelona (evt-001)`, **Operation Type** = `Reserve Only`, **Number of Operations** = `1`. The stake is random ($10-$200). Click **Run Simulation** several times until balance is low | Balance decreases with each accepted bet |
| 3 | Continue placing bets until one is rejected | Activity log shows RESERVE FAIL — insufficient funds or MAX_STAKE exceeded |
| 4 | Verify in Backoffice > Players > Juan Perez | Balance >= 0 always |
| 5 | Or run **QA Tests** tab > **AF-2: No Negative Balance** | Test sends $501 stake for MEDIUM player (limit $500). Should show PASSED |

### AF-3: Risk Rule Compliance

| # | Step | Expected |
|---|------|----------|
| 1 | Go to **QA Tests** tab, run **AF-3: Blocked Player Rejected** | Test sends bet for Diego Torres (BLOCKED). Should show PASSED: "BLOCKED player correctly rejected" |
| 2 | In Simulator, set **Player** = `Diego Torres (player-005)`, **Operation Type** = `Reserve Only`, click **Run Simulation** | Activity log shows RESERVE FAIL |
| 3 | In Simulator, set **Player** = `Ana Garcia (player-004)` (HIGH risk). The random stake may exceed $200 limit. Run several times | Some bets rejected with MAX_STAKE for HIGH ($200 limit) |
| 4 | Check Backoffice > Signals (`http://localhost:3002/signals`) | Risk signals logged for each rejected bet |

---

## 1. Provider Operations via Simulator

Test all 4 provider operations using the Simulator operation types.

### TC-1.1: Reserve (Happy Path)

| # | Step | Expected |
|---|------|----------|
| 1 | Open Simulator. Set: **Player** = `Carlos Mendez (player-001)`, **Event** = `Real Madrid vs Barcelona (evt-001)`, **Operation Type** = `Reserve Only`, **Number of Operations** = `1`, **Delay** = `500`. Click **Run Simulation** | Activity log: RESERVE OK. Results: 1 total, 1 successful |
| 2 | Check Backoffice > Bets (`http://localhost:3002/bets`) | New bet with status `reserved` |
| 3 | Check Backoffice > Players > Carlos Mendez | Balance decreased by the stake amount |

### TC-1.2: Full Flow (Reserve + Debit + Settle)

| # | Step | Expected |
|---|------|----------|
| 1 | Set: **Player** = `Carlos Mendez (player-001)`, **Event** = `Real Madrid vs Barcelona (evt-001)`, **Operation Type** = `Full Flow`, **Number of Operations** = `1`. Click **Run Simulation** | Activity log: RESERVE OK, DEBIT OK, SETTLE OK (3 entries) |
| 2 | Check Backoffice > Bets | Bet status is `won` or `lost` (random) |
| 3 | If won: balance increased by payout. If lost: balance = balance after reserve (no refund) | — |

### TC-1.3: Reserve + Debit

| # | Step | Expected |
|---|------|----------|
| 1 | Set: **Operation Type** = `Reserve + Debit`, **Number of Operations** = `1`. Click **Run Simulation** | Activity log: RESERVE OK, DEBIT OK (2 entries) |
| 2 | Check Backoffice > Bets | Bet status is `debited` |
| 3 | Player balance unchanged after debit (was already deducted at reserve) | — |

### TC-1.4: Custom (Reserve + Debit + Cancel)

| # | Step | Expected |
|---|------|----------|
| 1 | Set: **Operation Type** = `Custom`, **Number of Operations** = `1`. Click **Run Simulation** | Activity log: RESERVE OK, DEBIT OK, CANCEL OK (3 entries) |
| 2 | Check Backoffice > Bets | Bet status is `cancelled` |
| 3 | Player balance restored (stake refunded) | — |

### TC-1.5: Multiple Operations

| # | Step | Expected |
|---|------|----------|
| 1 | Set: **Player** = `Maria Lopez (player-002)`, **Event** = `Random`, **Operation Type** = `Full Flow`, **Number of Operations** = `5`, **Delay** = `500`. Click **Run Simulation** | Activity log fills with 15 entries (5 x 3 steps). Progress bar advances to 100% |
| 2 | Results summary shows breakdown by type (reserve, debit, settle) | Counts correct |
| 3 | Check Backoffice > Bets | 5 new bets visible |

### TC-1.6: Out-of-Order Settle (via QA Tests)

| # | Step | Expected |
|---|------|----------|
| 1 | Go to **QA Tests** tab, run **OP-6: Out-of-Order Settle** | Test reserves then settles directly (skips debit). Should show PASSED |

---

## 2. Idempotency (Stripe Pattern)

> These tests require sending the exact same reserveId twice with controlled payloads. Use the **QA Tests** tab (`http://localhost:3003/qa`).

### TC-2.1: Idempotent Replay

| # | Step | Expected |
|---|------|----------|
| 1 | Go to **QA Tests** tab, run **IDEM-1: Idempotent Replay** | PASSED: "Replay returned identical cached response" |

### TC-2.2: Fingerprint Mismatch

| # | Step | Expected |
|---|------|----------|
| 1 | Run **IDEM-2: Fingerprint Mismatch** | PASSED: "Fingerprint mismatch correctly returned 422" |

### TC-2.3: Debit Replay

| # | Step | Expected |
|---|------|----------|
| 1 | Run **IDEM-3: Debit Replay** | PASSED: "Debit replay returned cached response" |

---

## 3. Risk Engine Policies

> Use the **QA Tests** tab for precise stake/payout control. The Simulator uses random stakes so it's harder to test exact thresholds.

### TC-3.1: MAX_STAKE per Risk Level

| # | Step | Expected |
|---|------|----------|
| 1 | QA Tests > **RISK-1: MAX_STAKE LOW ($1,000)** — sends $1,001 for player-001 | PASSED: rejected |
| 2 | QA Tests > **RISK-2: MAX_STAKE MEDIUM ($500)** — sends $501 for player-003 | PASSED: rejected |
| 3 | QA Tests > **RISK-3: MAX_STAKE HIGH ($200)** — sends $201 for player-004 | PASSED: rejected |
| 4 | QA Tests > **RISK-4: MAX_STAKE Within Limit** — sends $100 for player-001 | PASSED: accepted |

### TC-3.2: LIVE_BET_LIMIT

| # | Step | Expected |
|---|------|----------|
| 1 | QA Tests > **RISK-5: Live Bet Limit** — sends $501 live bet for player-001 (limit $500) | PASSED: rejected |
| 2 | To test manually: Simulator > **Player** = `Carlos Mendez`, **Event** = `Man City vs Liverpool (evt-002)` (live event), run Reserve Only. Random stake under $500 should be accepted | RESERVE OK |

### TC-3.3: MAX_PAYOUT

| # | Step | Expected |
|---|------|----------|
| 1 | QA Tests > **RISK-6: Max Payout** — sends potentialPayout $50,001 for player-001 (limit $50,000) | PASSED: rejected |

### TC-3.4: BLOCKED Player

| # | Step | Expected |
|---|------|----------|
| 1 | Simulator > **Player** = `Diego Torres (player-005)`, any event, **Reserve Only**, click **Run Simulation** | RESERVE FAIL in activity log |
| 2 | QA Tests > **AF-3: Blocked Player Rejected** | PASSED |

### TC-3.5: Signal Recording

| # | Step | Expected |
|---|------|----------|
| 1 | QA Tests > **RISK-7: Signals Recorded** | PASSED: signals endpoint returns entries |
| 2 | Check Backoffice > Signals (`http://localhost:3002/signals`) | Signals visible with code, severity, player name |

### TC-3.6: VELOCITY Policy (Bets per Minute)

| # | Step | Expected |
|---|------|----------|
| 1 | Simulator > **Player** = `Carlos Mendez (player-001)`, **Event** = `Random`, **Operation Type** = `Reserve Only`, **Number of Operations** = `20`, **Delay** = `0`. Click **Run Simulation** | First 15 bets accepted, 16th+ rejected with VELOCITY signal (limit 15/min for LOW) |
| 2 | Check Activity Log | Early entries show OK, later entries show FAIL |

### TC-3.7: TOTAL_EXPOSURE Policy

| # | Step | Expected |
|---|------|----------|
| 1 | After `pnpm db:reset`, Simulator > **Player** = `Carlos Mendez (player-001)` (balance $5,000, LOW exposure limit $10,000). **Reserve Only**, **Number of Operations** = `50`, **Delay** = `0`. Click **Run Simulation** | Bets accepted until total active exposure exceeds $10,000, then rejected |
| 2 | Check Activity Log for FAIL entries | Should show TOTAL_EXPOSURE rejection reason |

---

## 4. Sports App (http://localhost:3000)

### TC-4.1: Home Page — Events Grid

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3000` | Events grid loads with 5 seeded events |
| 2 | Events show team names, status badge (upcoming/live), start time | Visible and correctly formatted |
| 3 | Live events have distinct badge (e.g., red "LIVE") | Man City vs Liverpool, Inter Miami vs LA Galaxy show live |
| 4 | Clicking an event navigates to `/match/[id]` | Match detail page loads |

### TC-4.2: Match Detail & Bet Slip

| # | Check | Expected |
|---|-------|----------|
| 1 | Click "Real Madrid vs Barcelona" on home page | Match detail shows event name, teams, markets (Match Winner, Over/Under 2.5, Both Teams Score), selections with odds |
| 2 | Click a selection (e.g., "Real Madrid" at 2.10) | Selection appears in bet slip |
| 3 | Enter stake amount (e.g., 50) | Potential payout calculated = $50 x 2.10 = $105.00 |
| 4 | Select player from dropdown, click "Place Bet" | Reserve sent to gateway, success/rejection feedback shown |

### TC-4.3: Account Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3000/account` | Player selector visible |
| 2 | Select "Carlos Mendez" | Balance displayed (e.g., $5,000.00) |
| 3 | Bet history table shows placed bets | Status, stake, payout, date columns |
| 4 | After placing new bets via Simulator, refresh account page | New bets appear in history |

### TC-4.4: Event Filters

| # | Check | Expected |
|---|-------|----------|
| 1 | Filter by "live" events | Only 2 events shown: Man City vs Liverpool, Inter Miami vs LA Galaxy |
| 2 | Filter by "upcoming" events | Only 3 events shown |
| 3 | Clear filter | All 5 events shown |

---

## 5. Backoffice App (http://localhost:3002)

### TC-5.1: Dashboard

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002` | Dashboard loads with KPI cards |
| 2 | KPI cards show: total bets, total players (5), active alerts, total volume | Correct numbers matching DB |
| 3 | Recent bets table visible | Shows latest bets with status badges |
| 4 | Recent alerts/signals visible | Shows latest risk signals |

### TC-5.2: Players Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/players` | List of 5 seeded players |
| 2 | Columns: Name, External ID, Balance, Risk Level, Risk Score | All populated correctly |
| 3 | Risk level badges color-coded (LOW=green, MEDIUM=yellow, HIGH=red, BLOCKED=dark) | — |
| 4 | Click "Carlos Mendez" or "View" button | Navigates to `/players/player-001` |

### TC-5.3: Player Detail

| # | Check | Expected |
|---|-------|----------|
| 1 | On player detail page: name, external_id, balance, risk level badge, risk score gauge | All fields visible |
| 2 | "Recent Bets" section | Lists bets for this player only |
| 3 | "Risk Signals" section | Lists signals for this player (or "No risk signals recorded." if none) |

### TC-5.4: Bets Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/bets` | All bets listed |
| 2 | Columns: Reserve ID, Player, Stake, Payout, Status, Date | Visible and correct |
| 3 | Status badges: reserved (blue), debited (yellow), won (green), lost (red), cancelled (gray) | Color-coded |

### TC-5.5: Rules Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/rules` | Risk rules listed, grouped by policy code |
| 2 | 20 rules visible with columns: Code, Name, Risk Level, Value, Active | — |
| 3 | Verify thresholds: MAX_STAKE LOW=$1,000, MEDIUM=$500, HIGH=$200 | Matches seed data table below |

### TC-5.6: Signals Page

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3002/signals` | Risk signals listed (may be empty on fresh DB) |
| 2 | After running QA tests or triggering rejections in Simulator | Signals appear with code, severity, player name, bet reserve ID, details |

### TC-5.7: Sidebar Navigation

| # | Check | Expected |
|---|-------|----------|
| 1 | Sidebar shows links: Dashboard, Players, Bets, Risk Rules, Signals | All visible |
| 2 | Clicking each link navigates to the correct page | — |
| 3 | Active link is highlighted with accent color | — |

---

## 6. Simulator App (http://localhost:3003)

### TC-6.1: Simulator Tab

| # | Check | Expected |
|---|-------|----------|
| 1 | Navigate to `http://localhost:3003` | Simulator tab active, control panel loads |
| 2 | Configuration form shows: Gateway URL, Source Name, Player (dropdown with names), Event (dropdown with names + Random option), Operation Type (4 radio buttons), Number of Operations, Delay | All fields visible and functional |
| 3 | Player dropdown shows: `Carlos Mendez (player-001)`, `Maria Lopez (player-002)`, etc. | Names with IDs |
| 4 | Event dropdown shows: `Random`, `Real Madrid vs Barcelona (evt-001)`, `Man City vs Liverpool (evt-002)`, etc. | Names with IDs |

### TC-6.2: Single Operation

| # | Step | Expected |
|---|------|----------|
| 1 | Set: **Player** = `Carlos Mendez (player-001)`, **Event** = `Real Madrid vs Barcelona (evt-001)`, **Operation Type** = `Reserve Only`, **Ops** = `1`. Click **Run Simulation** | Activity log shows 1 entry: RESERVE with OK/FAIL, response time in ms |
| 2 | Results summary appears: Total Ops = 1, Successful = 1 (or 0 if rejected), Avg Response time | Correct counts |

### TC-6.3: Batch Operations

| # | Step | Expected |
|---|------|----------|
| 1 | Set: **Player** = `Maria Lopez (player-002)`, **Event** = `Random`, **Operation Type** = `Full Flow`, **Ops** = `10`, **Delay** = `200`. Click **Run Simulation** | Progress bar advances. Activity log fills with 30 entries (10 x 3 steps). Status shows "running" then "completed" |
| 2 | Results summary: breakdown by type (reserve, debit, settle) | Totals match |
| 3 | Click **Clear** to reset the log | Log cleared, status back to idle |

### TC-6.4: QA Tests Tab

| # | Step | Expected |
|---|------|----------|
| 1 | Click **QA Tests** in the header navigation | QA Test Runner page loads |
| 2 | 4 test groups visible: Auto-Fail Conditions (3), Provider Operations (7), Idempotency (3), Risk Engine (8) | 18 total tests |
| 3 | Click **Run All** | All tests execute sequentially. Progress bar shows passed/failed. Each test shows green check or red X |
| 4 | Click individual **Play** button on any test | Only that test runs |
| 5 | Click **Run** on a group header | All tests in that group run |
| 6 | Click **Reset** | All test states cleared |

---

## 7. Cross-App Data Consistency

### TC-7.1: Bet Placed in Sports → Visible in Backoffice

| # | Step | Expected |
|---|------|----------|
| 1 | In Sports app (`http://localhost:3000`), click an event, select a market, enter stake, place bet | Bet accepted |
| 2 | Open Backoffice > Bets (`http://localhost:3002/bets`) | Same bet appears with matching reserve ID, stake, status |
| 3 | Open Backoffice > Dashboard | Bet count incremented |

### TC-7.2: Simulation Activity → Visible in Backoffice

| # | Step | Expected |
|---|------|----------|
| 1 | In Simulator, run `Full Flow` with **Ops** = `5` for `Maria Lopez (player-002)` | 5 bets generated |
| 2 | Open Backoffice > Dashboard | KPIs updated (total bets, volume) |
| 3 | Open Backoffice > Players > Maria Lopez | Balance changed, bets visible in player detail |
| 4 | If any bets were rejected, check Backoffice > Signals | Risk signals visible |

### TC-7.3: Balance Consistency Across Apps

| # | Step | Expected |
|---|------|----------|
| 1 | Note Carlos Mendez balance in Sports > Account (`http://localhost:3000/account`) | e.g., $5,000.00 |
| 2 | Note same balance in Backoffice > Players (`http://localhost:3002/players`) | Same value |
| 3 | In Simulator, place a bet for Carlos Mendez (Reserve Only, 1 op) | Balance changes |
| 4 | Refresh both Sports Account and Backoffice Players pages | Both show identical updated balance |

---

## 8. Transactions Ledger (Audit Trail)

### TC-8.1: Ledger Endpoint

| # | Step | Expected |
|---|------|----------|
| 1 | QA Tests > **RISK-8: Transactions Ledger** | PASSED: "Transactions ledger has N entries" |
| 2 | Or open `http://localhost:3001/api/transactions` in browser | JSON array with entries containing: idempotencyKey, type, amount, balanceAfter, playerName, createdAt |

### TC-8.2: Full Lifecycle in Ledger

| # | Step | Expected |
|---|------|----------|
| 1 | In Simulator, set **Player** = `Carlos Mendez`, **Operation Type** = `Full Flow`, **Ops** = `1`. Run | RESERVE OK, DEBIT OK, SETTLE OK |
| 2 | Open `http://localhost:3001/api/transactions` | Entries include: `reserve` (negative amount), `settle_win` (positive) or `settle_loss` (zero) |
| 3 | `balanceAfter` on each entry matches the actual balance at that point | Consistent audit trail |

### TC-8.3: Cancel in Ledger

| # | Step | Expected |
|---|------|----------|
| 1 | In Simulator, set **Operation Type** = `Custom` (reserve + debit + cancel), **Ops** = `1`. Run | RESERVE OK, DEBIT OK, CANCEL OK |
| 2 | Open `http://localhost:3001/api/transactions` | Entries include: `reserve` (-stake), `cancel` (+stake) |
| 3 | Net effect: `balanceAfter` on cancel entry = `balanceAfter` before the reserve | Balance fully restored |

---

## 9. Gateway API Health & Infrastructure

### TC-9.1: Health Check

| # | Step | Expected |
|---|------|----------|
| 1 | QA Tests > **OP-7: Health Check** | PASSED: "Gateway healthy" |
| 2 | Or open `http://localhost:3001/health` in browser | 200 OK |

### TC-9.2: Docker Services

| # | Step | Expected |
|---|------|----------|
| 1 | Run `pnpm status` in terminal | All 5 services show green (Running) |
| 2 | Run `docker ps` | 5 containers: gannar-postgres, gannar-gateway, gannar-sports, gannar-backoffice, gannar-simulator |
| 3 | Run `docker logs gannar-db-init` | Contains "Seed completed successfully" |

### TC-9.3: Database Reset & Re-seed

| # | Step | Expected |
|---|------|----------|
| 1 | Run `pnpm db:reset` | Output: "Database reset", "migrations applied", "Seed completed successfully" |
| 2 | Verify in Backoffice > Players | 5 players with original balances ($5,000, $12,000, $800, $25,000, $100) |
| 3 | Verify in Backoffice > Bets | Empty (no bets after reset) |

---

## 10. Visual & UX Checklist

| # | Check | Expected |
|---|-------|----------|
| 1 | All 3 apps use dark theme (#0B1426 background) | Consistent GANNAR branding |
| 2 | Montserrat font loads correctly | Check via browser DevTools > Computed styles |
| 3 | Tailwind CSS styles applied (not unstyled HTML) | Visual inspection — cards, badges, tables styled |
| 4 | Responsive layout on mobile viewport (375px) | No horizontal scroll, elements stack |
| 5 | Lucide icons render correctly | Icons visible in sidebar, buttons, badges |
| 6 | No console errors in browser DevTools | Clean console (no red errors) |
| 7 | Simulator header shows "Simulator" and "QA Tests" navigation tabs | Both tabs functional |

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
