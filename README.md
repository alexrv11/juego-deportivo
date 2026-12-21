# CashBet Risk — Sports Betting Risk Management System

Real-time risk management engine for a sports betting provider. Evaluates and decides whether to accept or reject bets based on configurable risk policies, maintains consistent player balances under high concurrency (1,000+ req/s), and handles provider retries and out-of-order messages — all with p99 < 300ms.

## Architecture

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│    sports    │  │  simulator   │  │  backoffice  │
│   :3000      │  │   :3003      │  │   :3002      │
│  (Next.js)   │  │  (Next.js)   │  │  (Next.js)   │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                 │                  │
       └─────────────────┼──────────────────┘
                         │
                  ┌──────▼──────┐
                  │  REST API   │
                  │   :3001     │
                  │  (Fastify)  │
                  └──────┬──────┘
                         │
                  ┌──────▼──────┐
                  │ PostgreSQL  │
                  │   :5432     │
                  └─────────────┘
```

**Monorepo** (Turborepo + pnpm workspaces) with 3 bounded contexts following DDD:

| Context | Responsibility |
|---------|---------------|
| **Wallet** | Player balance, reserves, settlements, refunds |
| **Betting** | Bet lifecycle (reserve → debit → settle/cancel), state machine |
| **Risk** | 8 configurable policies, signal scoring, risk levels (LOW → BLOCKED) |

## Tech Stack

- **Frontend**: Next.js 15, React 19, Tailwind CSS v4, TanStack Query, Recharts, Lucide
- **API Server**: Fastify 5 (REST API for provider operations + query endpoints), pg (raw SQL on hot path), Zod validation
- **Database**: PostgreSQL 16, `SELECT FOR UPDATE` row locking, `CHECK (balance >= 0)`
- **Testing**: Vitest (66 unit tests), Playwright (26 E2E tests), k6 (load tests)
- **CI/CD**: GitHub Actions (type-check → coverage → E2E with PostgreSQL service)
- **Observability**: Sentry (error tracking + performance), pino (structured logging)

## Quick Start

### Prerequisites

- Node.js >= 20
- pnpm 9
- Docker (for PostgreSQL)

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Start PostgreSQL
docker compose up -d postgres

# 3. Create .env file
cp .env.example .env
# Or create manually:
# DATABASE_URL=postgres://cashbet:cashbet_dev@localhost:5432/cashbet_risk

# 4. Run migrations and seed
pnpm db:migrate
pnpm db:seed

# 5. Start all apps in development
pnpm dev
```

This starts:
- **Sports app** → http://localhost:3000 (player-facing betting UI)
- **Gateway** → http://localhost:3001 (Fastify API for provider operations)
- **Backoffice** → http://localhost:3002 (admin dashboard, risk rules, signals)
- **Simulator** → http://localhost:3003 (generate test traffic against gateway)

### Docker (gateway + database)

```bash
docker compose up
```

## Project Structure

```
cashbet-risk/
├── apps/
│   ├── sports/           Next.js — Player front (events, bet slip, account)
│   ├── backoffice/       Next.js — Admin panel (dashboard, players, rules, signals)
│   └── simulator/        Next.js — Traffic generator (configurable, real-time logs)
├── server/
│   └── gateway/          Fastify REST API — Provider operations + query endpoints
│       └── src/
│           ├── domain/           Pure domain logic (entities, value objects, policies)
│           ├── application/      Commands (CQRS write side), event handlers
│           ├── infrastructure/   PostgreSQL repositories, event bus
│           └── interfaces/       HTTP routes, Zod schemas, DI container
├── packages/
│   ├── ui/               Shared components (Button, Card, Badge, Table)
│   ├── db/               Drizzle schema, migrations, seed data
│   ├── types/            Shared TypeScript interfaces
│   └── risk-engine/      Risk engine type re-exports
├── e2e/                  Playwright E2E tests (API-level)
├── load-tests/           k6 load test scripts
└── docs/
    └── DESIGN.md         Full system design specification
```

## Provider Operations

The gateway exposes 4 operations for the betting provider:

| Operation | Endpoint | Balance Effect | Description |
|-----------|----------|---------------|-------------|
| **Reserve** | `POST /api/reserve` | `-stake` | Evaluate risk, reserve funds, create bet |
| **Debit** | `POST /api/debit` | none | Confirm reserved bet |
| **Settle** | `POST /api/settle` | `+payout` (win) | Resolve bet as won or lost |
| **Cancel** | `POST /api/cancel` | `+stake` (refund) | Cancel and refund reserved bet |

### Key Guarantees

- **No duplicate charges**: Stripe-pattern idempotency (claim/complete with fingerprint validation)
- **No negative balances**: `CHECK (balance >= 0)` constraint + `SELECT FOR UPDATE` row locking
- **Risk enforcement**: 8 configurable policies evaluated per bet, any critical signal → reject
- **Out-of-order handling**: Settle accepted for bets in RESERVED or DEBITED state
- **Audit trail**: Append-only `transactions` ledger records every balance mutation

## Risk Engine

8 policies evaluated in real-time per bet:

| Policy | What it checks |
|--------|---------------|
| MAX_STAKE | Bet exceeds per-level stake limit |
| MAX_PAYOUT | Potential payout exceeds limit |
| VELOCITY | Too many bets per minute |
| STAKE_ESCALATION | Stake growing >X% over recent bets |
| EVENT_CONCENTRATION | Over-exposure on a single event |
| TOTAL_EXPOSURE | Total pending exposure exceeds limit |
| LIVE_BET_LIMIT | Live bet stake exceeds level limit |
| WIN_RATE_ANOMALY | Win rate over recent bets exceeds threshold |

Risk levels: **LOW** (0-19) → **MEDIUM** (20-49) → **HIGH** (50-79) → **BLOCKED** (80+)

Thresholds are configurable per level via the `risk_rules` table and editable from the backoffice.

## Testing

```bash
# Unit tests (66 tests)
pnpm test

# Unit tests with coverage
pnpm -F @cashbet/gateway test:coverage

# E2E tests (26 tests — requires running gateway + seeded database)
npx playwright test

# Load tests (requires k6 installed)
k6 run load-tests/bet-lifecycle.js
```

## Database

PostgreSQL 16 with 10 tables:

`players`, `events`, `markets`, `selections`, `bets`, `bet_selections`, `transactions` (append-only ledger), `risk_signals`, `risk_rules`, `rule_change_history`, `idempotency_keys`

```bash
# Generate migration from schema changes
pnpm db:generate

# Apply migrations
pnpm db:migrate

# Seed sample data (5 players, 5 events, 20 risk rules)
pnpm db:seed
```

## API Quick Reference

```bash
# Health check
curl http://localhost:3001/health

# Place a bet
curl -X POST http://localhost:3001/api/reserve \
  -H 'Content-Type: application/json' \
  -d '{"source":"test","reserveId":"bet-001","playerId":"player-001","currency":"USD","stake":"50.00","potentialPayout":"125.00","selections":[{"eventId":"evt-001","market":"Match Winner","odds":"2.50","isLive":false}]}'

# Query endpoints (backoffice)
curl http://localhost:3001/api/events
curl http://localhost:3001/api/players
curl http://localhost:3001/api/bets
curl http://localhost:3001/api/rules
curl http://localhost:3001/api/signals
curl http://localhost:3001/api/transactions
curl http://localhost:3001/api/dashboard
```

## CI/CD

GitHub Actions pipeline (`.github/workflows/ci.yml`):

1. **Type Check & Unit Tests** — `tsc --noEmit` on all packages + Vitest with coverage
2. **E2E Tests** — PostgreSQL service, migrate, seed, start gateway, Playwright

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | — | PostgreSQL connection string |
| `PORT` | `3001` | Gateway server port |
| `NODE_ENV` | `development` | Environment (`development`, `production`, `test`) |
| `LOG_LEVEL` | `info` | Pino log level |
| `SENTRY_DSN` | — | Sentry DSN for error tracking (optional) |
