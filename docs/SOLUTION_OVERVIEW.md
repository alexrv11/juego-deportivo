# CashBet Risk Management System — Solution Overview

**Prueba Tecnica: Senior Fullstack Developer**
**Candidato:** Alex
**Fecha:** Diciembre 2026

---

## 1. Executive Summary

Sistema de gestion de riesgo en tiempo real para un proveedor de apuestas deportivas. Evalua, acepta o rechaza apuestas bajo concurrencia (1,000 req/s), mantiene integridad financiera (sin cobros duplicados, sin saldos negativos), y aplica 8 politicas de riesgo configurables — todo con p99 < 300ms.

**Resultado:** Monorepo production-ready con 3 aplicaciones frontend, 1 API gateway, motor de riesgo, idempotencia Stripe-pattern, y 21 tests automatizados verificables desde el navegador.

---

## 2. Requirements Checklist

### 2.1 Auto-Fail Conditions (Mandatory)

| # | Requirement | Status | Implementation |
|---|-------------|--------|----------------|
| AF-1 | No duplicate charges | DONE | Idempotency keys table with claim/complete pattern. SHA-256 fingerprint detects key reuse with different params. Same reserveId returns cached response. |
| AF-2 | No negative balances | DONE | PostgreSQL `CHECK (balance >= 0)` constraint + `SELECT FOR UPDATE` row-level locking. Balance deducted atomically in `reserve`, not `debit`. |
| AF-3 | Risk rule compliance | DONE | 8 policies evaluated on every `reserve`. Any CRITICAL signal = reject. BLOCKED players rejected immediately. |

### 2.2 Provider Operations

| # | Operation | Status | Details |
|---|-----------|--------|---------|
| OP-1 | Reserve | DONE | Risk evaluation + balance deduction + bet creation in single transaction |
| OP-2 | Debit | DONE | Confirms reserved bet, transitions status to `debited` |
| OP-3 | Settle | DONE | Handles win/loss. Supports out-of-order (settle before debit) |
| OP-4 | Cancel | DONE | Full refund, restores balance, transitions to `cancelled` |
| OP-5 | Cash Out | DONE | Partial payout with 5% house margin, `cashed_out` terminal state |

### 2.3 Concurrency & Resilience

| # | Requirement | Status | Implementation |
|---|-------------|--------|----------------|
| C-1 | 1,000 req/s | DONE | Fastify standalone (2-3x faster than Next.js API Routes), pg direct driver |
| C-2 | Retry handling | DONE | Idempotent replay returns cached response (Stripe pattern) |
| C-3 | Out-of-order messages | DONE | Settle accepts bets in `reserved` or `debited` status |
| C-4 | Crash recovery | DONE | PostgreSQL transactions — commit or rollback, no intermediate state |

### 2.4 Frontend Applications

| # | App | Status | Features |
|---|-----|--------|----------|
| F-1 | Sports (Player Front) | DONE | Events grid, match detail, bet slip, account page, cash-out UI |
| F-2 | Backoffice (Admin) | DONE | Dashboard KPIs, players, bets, risk rules, signals, player detail |
| F-3 | Simulator | DONE | Configurable load generator, advanced options, replay, QA test runner |

### 2.5 Quality & Testing

| # | Requirement | Status | Implementation |
|---|-------------|--------|----------------|
| Q-1 | QA Test Cases | DONE | 50+ test cases documented in `QA_TEST_CASES.md` |
| Q-2 | Automated Tests | DONE | 21 browser-executable tests in QA Test Runner |
| Q-3 | Test Coverage | DONE | Auto-fail, idempotency, risk engine, provider ops, cross-app consistency |
| Q-4 | Load Testing | DONE | k6 scripts for 1,000 req/s simulation |

---

## 3. Architecture Design

### 3.1 High-Level Architecture

```
+----------------+  +----------------+  +----------------+
|    Sports App  |  | Simulator App  |  | Backoffice App |
|  (Next.js 15)  |  |  (Next.js 15)  |  |  (Next.js 15)  |
|  Port 3000     |  |  Port 3003     |  |  Port 3002     |
+-------+--------+  +-------+--------+  +-------+--------+
        |                    |                    |
        +--------------------+--------------------+
                             |
                    +--------v---------+
                    |  Fastify Gateway |
                    |  (Hot Path API)  |
                    |  Port 3001       |
                    |                  |
                    |  +------------+  |
                    |  | Risk       |  |
                    |  | Engine     |  |
                    |  +------------+  |
                    |  +------------+  |
                    |  | Idempotency|  |
                    |  | Store      |  |
                    |  +------------+  |
                    +--------+---------+
                             |
                    +--------v---------+
                    |   PostgreSQL 16  |
                    |   (ACID, Locks)  |
                    +------------------+
```

### 3.2 Domain-Driven Design

Three bounded contexts organized in clean DDD layers:

| Context | Type | Responsibility |
|---------|------|---------------|
| **Wallet** | Core Domain | Player balance, reserves, settlements, transaction ledger |
| **Betting** | Core Domain | Bet lifecycle, selections, state machine, parlays |
| **Risk** | Core Domain | Risk evaluation, signals, policies, scoring, risk levels |

**DDD Layers:**
```
Interfaces (HTTP) -> Application (Commands) -> Domain (Pure Logic) -> Infrastructure (PG)
```

- **Domain Layer**: Entities, Value Objects, Aggregates, Domain Events, Policies — zero dependencies
- **Application Layer**: CQRS Commands (write path), Event Handlers
- **Infrastructure Layer**: PostgreSQL repositories implementing domain interfaces
- **Interfaces Layer**: Fastify routes, Zod schemas, DI Container

### 3.3 Key Aggregates

```
Bet (Aggregate Root)
  |-- BetSelection[]       (child entities)
  |-- ReserveId            (idempotency + identity)
  |-- BetStatus            (state machine: reserved -> debited -> won/lost/cancelled/cashed_out)

PlayerWallet (Aggregate Root)
  |-- Money (balance)      (CHECK >= 0 in DB)
  |-- Domain Events        (BalanceReserved, BalanceSettled, BalanceReleased)

RiskProfile (Aggregate Root)
  |-- RiskLevel            (LOW/MEDIUM/HIGH/BLOCKED)
  |-- RiskScore            (0-100, temporal decay)
  |-- Signals              (tracked per evaluation)
```

---

## 4. Implementation Strategy

### 4.1 Approach: Domain-First, Outside-In

1. **Domain Model First** — Pure TypeScript entities, value objects, and policies with no framework dependencies
2. **Infrastructure** — PostgreSQL schema with constraints (`CHECK`, `FOR UPDATE`, `UNIQUE`)
3. **Application Commands** — Orchestrate domain operations within transactions
4. **HTTP Interface** — Thin Fastify routes validating with Zod, delegating to commands
5. **Frontend Apps** — React components consuming the gateway API

### 4.2 Critical Decision: Balance Deduction at Reserve

Balance is deducted during `reserve` (not `debit`) to prevent over-commitment:

```
reserve: balance -= stake    (immediate lock)
debit:   no balance change   (confirmation only)
settle:  balance += payout   (if won)
cancel:  balance += stake    (full refund)
```

This ensures that concurrent reserves from the same player cannot collectively exceed the available balance.

### 4.3 Idempotency: Stripe Claim/Complete Pattern

Based on Stripe's production implementation (Brandur Leach):

```
Request A: claim(key) -> "claimed"      -> process -> complete(key, response)
Request B: claim(key) -> "in_progress"  -> 409 Conflict (retry later)
Request C: claim(key) -> "completed"    -> return cached response
Request D: claim(key) -> "fingerprint_mismatch" -> 422 Error
```

**Why not check/record?** The naive pattern has a race condition: two concurrent requests pass the check before either records. The Stripe pattern uses `INSERT ... ON CONFLICT` as an atomic lock — first writer wins.

**Key scoping per operation:**
| Operation | Key Format |
|-----------|-----------|
| reserve   | `{reserveId}` |
| debit     | `debit:{reserveId}` |
| settle    | `settle:{reserveId}` |
| cancel    | `cancel:{reserveId}` |
| cashout   | `cashout:{reserveId}` |

### 4.4 Risk Engine: 8 Configurable Policies

Each policy evaluates independently and emits signals:

| Policy | Detection | Signal | Severity |
|--------|----------|--------|----------|
| MAX_STAKE | Individual bet exceeds level limit | CRITICAL | Reject |
| VELOCITY | Bets/minute exceeds threshold | WARNING/CRITICAL | Monitor/Reject |
| TOTAL_EXPOSURE | Total pending bets exceed limit | CRITICAL | Reject |
| EVENT_CONCENTRATION | Single event exposure too high | CRITICAL | Reject |
| STAKE_ESCALATION | Stakes growing > X% over last N bets | WARNING | Monitor |
| LIVE_BET_LIMIT | Live bet stake exceeds level limit | CRITICAL | Reject |
| MAX_PAYOUT | Potential payout exceeds limit | CRITICAL | Reject |
| WIN_RATE_ANOMALY | Win rate over last N bets > threshold | WARNING | Monitor |

**Risk levels with configurable thresholds:**

| Policy | LOW | MEDIUM | HIGH |
|--------|-----|--------|------|
| MAX_STAKE | $1,000 | $500 | $200 |
| MAX_PAYOUT | $50,000 | $20,000 | $5,000 |
| MAX_BETS/MIN | 15 | 10 | 5 |
| TOTAL_EXPOSURE | $10,000 | $5,000 | $2,000 |
| MAX_LIVE_STAKE | $500 | $200 | $50 |

**Dynamic scoring:** Risk score (0-100) increases with signal detection and decays over time (-1 point/hour of inactivity). Thresholds: 0-19 LOW, 20-49 MEDIUM, 50-79 HIGH, 80+ BLOCKED.

---

## 5. Tech Stack Justification

### 5.1 Why This Stack

| Technology | Reason |
|-----------|--------|
| **Next.js 15 + React 19** | Same stack as CASHBET production. SSR, RSC, API Routes for backoffice. Visual consistency. |
| **Fastify 5 (standalone)** | 2-3x faster than Next.js API Routes. Dedicated to hot path (reserve/debit/settle/cancel). Native schema validation. |
| **TypeScript (strict)** | End-to-end type safety from API schemas to UI components. Shared types package. |
| **PostgreSQL 16** | ACID transactions, `SELECT FOR UPDATE`, `CHECK (balance >= 0)`, JSONB. Industry standard for financial systems. |
| **pg (node-postgres)** | Direct driver for hot path — no ORM overhead on critical operations. |
| **Drizzle ORM** | Migrations, seed data, backoffice queries. Type-safe SQL for non-critical paths. |
| **Tailwind CSS v4** | CSS-first configuration, same convention as CASHBET. Dark mode via CSS variables. |
| **Turborepo + pnpm** | Parallel builds, smart caching, strict dependency deduplication. |
| **TanStack Query** | Server state cache with automatic invalidation. Optimistic updates for bet placement. |
| **Zod** | Runtime validation at API boundaries. Schema-first design. |
| **Docker Compose** | Local development: PostgreSQL + all services with one command (`make up`). |
| **AWS Amplify Gen 3** | Free tier covers hosting + PostgreSQL serverless. 3 independent apps, shared DB. |

### 5.2 Architecture Decision: Dual Backend

```
Next.js API Routes (Backoffice)     Fastify Standalone (Gateway)
  - Dashboard queries                 - reserve
  - Player management                 - debit
  - Rule editing                      - settle
  - Signal browsing                   - cancel
  - Latency: ~200ms OK                - cashout
                                      - Latency: p99 < 300ms required
```

Backoffice queries are read-heavy and latency-tolerant. Provider operations require deterministic sub-300ms response under 1,000 req/s concurrency. Separating them allows independent scaling and optimized tuning per workload.

---

## 6. Database Design

### 6.1 Schema (9 tables)

| Table | Purpose | Key Constraints |
|-------|---------|----------------|
| `players` | Player profiles + balance | `CHECK (balance >= 0)`, `UNIQUE (external_id)` |
| `events` | Sports events | `UNIQUE (external_id)` |
| `markets` | Betting markets per event | FK to events |
| `selections` | Odds per market | FK to markets |
| `bets` | Bet lifecycle | `UNIQUE (reserve_id)`, FK to players |
| `bet_selections` | Selections per bet | FK to bets |
| `transactions` | Append-only ledger | `UNIQUE (idempotency_key)`, balance_after |
| `risk_signals` | Risk evaluation results | FK to bets + players |
| `risk_rules` | Configurable thresholds | `UNIQUE (code)`, per risk_level |
| `idempotency_keys` | Stripe-pattern store | PK `(user_id, idempotency_key)`, TTL 24h |
| `rule_change_history` | Audit trail for rule edits | FK to risk_rules |

### 6.2 Concurrency Guarantees

| Threat | Solution |
|--------|----------|
| Two bets same player same ms | `SELECT ... FOR UPDATE` serializes by player row |
| Provider retry (same reserveId) | Idempotency lookup returns cached response |
| Mid-operation crash | Transaction rollback — consistent state on restart |
| Settle before debit | Accept settle for bets in `reserved` or `debited` |
| Negative balance attempt | `CHECK (balance >= 0)` enforced by PostgreSQL |
| 20K results/min burst | Settle/cancel skip risk evaluation — fast path |

---

## 7. Code Quality

### 7.1 Project Structure

```
cashbet-risk/
|-- apps/
|   |-- sports/          (Player-facing app, port 3000)
|   |-- backoffice/      (Admin panel, port 3002)
|   |-- simulator/       (Load generator + QA, port 3003)
|-- packages/
|   |-- ui/              (Shared design system components)
|   |-- types/           (Shared TypeScript interfaces)
|   |-- db/              (Drizzle schema, migrations, seed)
|   |-- risk-engine/     (Re-exports for domain types)
|-- server/
|   |-- gateway/         (Fastify hot path, DDD layers)
|       |-- domain/      (Pure business logic)
|       |-- application/ (Commands, event handlers)
|       |-- infrastructure/ (PG repositories)
|       |-- interfaces/  (HTTP routes, DI container)
|-- docs/                (Design docs, QA test cases)
|-- tests/               (E2E, load tests)
|-- docker-compose.yml
|-- Makefile
```

### 7.2 DDD Practices

- **Value Objects**: Money, ReserveId, BetStatus, Odds, RiskLevel, RiskScore — immutable, self-validating
- **Aggregates**: Bet (with BetSelection children), PlayerWallet, RiskProfile — enforce consistency boundaries
- **Domain Events**: BetPlaced, BetConfirmed, BetWon, BetCashedOut, RiskLevelChanged — decoupled communication
- **Policies**: 8 risk policies implementing common interface — open for extension, closed for modification
- **Repository interfaces in domain**, implementations in infrastructure — dependency inversion

### 7.3 Testing Strategy

| Layer | Tool | Purpose |
|-------|------|---------|
| Unit | Vitest | Domain logic, value objects, policies |
| Integration | Vitest + Testcontainers | Repository implementations, full command flow |
| E2E | Playwright | Cross-app user flows |
| Load | k6 | 1,000 req/s sustained, p99 measurement |
| QA | Browser-based runner | 21 automated tests covering all critical paths |

### 7.4 CI/CD Pipeline

```
Push to main
  |-- pnpm install (cached)
  |-- turbo lint           (ESLint)
  |-- turbo type-check     (tsc --noEmit)
  |-- turbo test           (Vitest)
  |-- turbo build          (All apps + packages)
  |-- Deploy: Amplify sports/
  |-- Deploy: Amplify backoffice/
  |-- Deploy: Amplify simulator/
```

---

## 8. QA Test Cases Summary

### 8.1 Automated Tests (QA Test Runner)

21 tests executable from `http://localhost:3003/qa`:

| Group | Tests | Coverage |
|-------|-------|----------|
| Auto-Fail Conditions | 3 | Duplicate charges, negative balance, blocked player |
| Provider Operations | 7 | Reserve, debit, settle, cancel, full flow, out-of-order, health |
| Idempotency | 3 | Replay, fingerprint mismatch, debit replay |
| Risk Engine | 9 | MAX_STAKE (3 levels), within limit, live bet, max payout, signals, ledger, cash out |

### 8.2 Manual Test Cases

50+ documented test cases in `QA_TEST_CASES.md` covering:
- All provider operations (single, batch, full lifecycle)
- Cross-app data consistency (Sports <-> Backoffice <-> Simulator)
- UI/UX checklist (dark theme, fonts, responsive, icons)
- Infrastructure (Docker, health checks, DB reset)

---

## 9. Infrastructure & Deployment

### 9.1 Local Development

```bash
make up          # Build and start all Docker services
make status      # Verify all services are healthy
make dev:sports  # Hot-reload for sports app development
make logs        # Tail all container logs
make clean       # Full reset (volumes + rebuild)
```

### 9.2 Production (AWS Amplify Gen 3)

3 independent Amplify apps sharing a single PostgreSQL serverless database:

| App | Domain | Purpose |
|-----|--------|---------|
| sports | sports.cashbet-risk.com | Player-facing |
| backoffice | admin.cashbet-risk.com | Admin panel |
| simulator | sim.cashbet-risk.com | QA & Demo |

**Cost estimate:**
- **Free tier**: $0/month (sufficient for the technical test)
- **Production (1K req/s)**: ~$90/month (Pro plan + overage)

vs. traditional architecture (EC2 + RDS + ELB): ~$445/month

---

## 10. Seed Data

The system ships with realistic seed data for immediate testing:

**5 Players** across all risk levels:
- Carlos Mendez (LOW, $5,000) — standard player
- Maria Lopez (LOW, $12,000) — high balance
- Juan Perez (MEDIUM, $800) — monitored
- Ana Garcia (HIGH, $25,000) — restricted
- Diego Torres (BLOCKED, $100) — all bets rejected

**5 Events** (3 upcoming, 2 live), **9 Markets**, **23 Selections**, **20 Risk Rules**

---

## 11. Key Design Decisions

| Decision | Justification |
|----------|--------------|
| Deduct balance at `reserve` (not `debit`) | Prevents over-commitment between reserve and debit |
| Fastify standalone for hot path | 2-3x faster than Next.js API Routes for p99 < 300ms |
| Stripe claim/complete over check/record | Eliminates race condition in concurrent duplicate detection |
| `SELECT FOR UPDATE` over optimistic locking | Simpler, deterministic, no retry loops under contention |
| Single PostgreSQL over event sourcing | Sufficient for 1K req/s, dramatically simpler |
| Risk rules in memory, periodic refresh | Avoids extra queries in critical path |
| Append-only transaction ledger | Complete audit trail, balance reconstructable at any point |
| 3 separate apps over monolith | Security isolation, independent deploy, optimized bundles |
| DDD with clean layer separation | Domain logic testable in isolation, swappable infrastructure |
| Turborepo + pnpm | Parallel builds, smart caching, strict dependency management |
