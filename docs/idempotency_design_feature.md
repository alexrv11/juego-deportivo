# Idempotency Design Feature

## Problem Statement

In a sports betting platform, the provider (game aggregator) communicates with our
internal wallet/betting gateway via HTTP calls: **reserve**, **debit**, **settle**, **cancel**.

Network failures, retries, and load balancer replays mean the same request can arrive
multiple times. Without idempotency guarantees:

- A player's balance gets debited twice for the same bet
- A winning payout is credited multiple times
- A cancelled bet releases funds more than once

**These are automatic-fail criteria in the CashBet technical test.**

---

## Industry Reference: How Stripe Does It

Based on [Brandur Leach's implementation](https://brandur.org/idempotency-keys)
(Stripe engineer) and [Stripe's API docs](https://stripe.com/docs/api/idempotent_requests):

### Core Principles

1. **Idempotency key is a client-provided token** (UUID v4 recommended, max 255 chars)
2. **Keys are scoped per user** — composite unique `(user_id, idempotency_key)`
3. **The INSERT is the lock** — first writer wins via `INSERT ... ON CONFLICT`
4. **Request fingerprint** — SHA-256 of canonicalized request body, stored and
   compared on replay. Mismatched params with the same key = error (not replay)
5. **Three possible outcomes** for a duplicate key:
   - `completed` → return cached response (header: `Idempotent-Replayed: true`)
   - `in_progress` → return 409 Conflict (another request is processing this key)
   - `fingerprint mismatch` → return 422 error (key reused with different params)
6. **24-hour TTL** — keys expire after 24h, periodic reaper deletes them
7. **Lock timeout** — `locked_at` column, reclaim stale locks from crashed processors

### Stripe's Table Schema (from rocket-rides-atomic)

```sql
CREATE TABLE idempotency_keys (
    id              BIGSERIAL   PRIMARY KEY,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    idempotency_key TEXT        NOT NULL CHECK (char_length(idempotency_key) <= 100),
    last_run_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_at       TIMESTAMPTZ DEFAULT now(),
    request_method  TEXT        NOT NULL CHECK (char_length(request_method) <= 10),
    request_params  JSONB       NOT NULL,
    request_path    TEXT        NOT NULL CHECK (char_length(request_path) <= 100),
    response_code   INT         NULL,
    response_body   JSONB       NULL,
    recovery_point  TEXT        NOT NULL CHECK (char_length(recovery_point) <= 50),
    user_id         BIGINT      NOT NULL
);

CREATE UNIQUE INDEX idempotency_keys_user_id_idempotency_key
    ON idempotency_keys (user_id, idempotency_key);
```

### Stripe's Atomic Phases Pattern

For multi-step operations (charge + create ride + send receipt), Stripe splits work
into atomic phases with a `recovery_point` column:

```
started → ride_created → charge_created → finished
```

Each phase commits its DB work + advances the recovery point in one transaction.
A background **Completer** worker retries stuck operations from their last recovery point.

---

## Provider Comparison

| Provider       | Header                 | Scope     | TTL  | Mismatch Behavior      |
|----------------|------------------------|-----------|------|------------------------|
| **Stripe**     | `Idempotency-Key`      | Per-user  | 24h  | Error returned         |
| **MercadoPago**| `X-Idempotency-Key`    | Per-user  | N/A  | Mandatory since Jan 2023 |
| **PayPal**     | `PayPal-Request-Id`    | Per-user  | N/A  | Rejects concurrent dupes |
| **Adyen**      | `Idempotency-Key`      | Per-key   | N/A  | Returns original response |
| **Square**     | `idempotency_key`      | In body   | N/A  | Error on payload change |

**Key insight**: MercadoPago made idempotency keys **mandatory** in January 2023 after
an increase in duplicated payments and refunds across their platform.

---

## Our Implementation: Claim/Complete Pattern

### Why Not Recovery Points?

Stripe uses recovery points because their operations span multiple systems (Stripe API +
local DB + email service). Our betting operations are **single-transaction** — all
state changes (wallet debit + bet creation + risk signals) happen in one PostgreSQL
transaction. If the transaction commits, everything succeeded. If it rolls back,
nothing happened. No intermediate recovery needed.

We adopt Stripe's **table design and concurrent-request handling** but skip the
recovery-point state machine.

### Database Schema

```sql
CREATE TABLE idempotency_keys (
    user_id             VARCHAR(50)  NOT NULL,     -- player: owner of the operation
    idempotency_key     VARCHAR(200) NOT NULL,     -- operation-scoped key
    source              VARCHAR(50)  NOT NULL,     -- provider/partner who sent the request
    fingerprint         CHAR(64)     NOT NULL,     -- SHA-256 of request body
    status              VARCHAR(12)  NOT NULL DEFAULT 'in_progress',
    locked_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    response_code       SMALLINT,
    response_body       JSONB,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at          TIMESTAMPTZ  NOT NULL DEFAULT now() + INTERVAL '24 hours',

    PRIMARY KEY (user_id, idempotency_key),
    CONSTRAINT status_values CHECK (status IN ('in_progress', 'completed', 'failed'))
);

CREATE INDEX idx_idempotency_expires ON idempotency_keys (expires_at);
CREATE INDEX idx_idempotency_source ON idempotency_keys (source);
```

**Composite PK `(user_id, idempotency_key)`** follows Stripe's `(user_id, idempotency_key)` pattern
exactly. The `user_id` is the **player** — the owner of the money movement. The `source`
column tracks which provider/partner originated the request, enabling:

- **Audit queries**: `WHERE source = 'pragmatic' AND user_id = 'player-001'`
- **Dispute resolution**: trace any operation back to its origin system
- **Per-provider analytics**: how many operations per provider, error rates, etc.

### Key Format

```
user_id: "player-001" | "player-002" | ...       (who owns the operation)
source:  "pragmatic" | "evolution" | "simulator"  (who sent the request)
idempotency_key: "reserve:{reserveId}:reserve"
                 "reserve:{reserveId}:debit"
                 "reserve:{reserveId}:settle"
                 "reserve:{reserveId}:cancel"
```

Scoped by `user_id` (player) + `reserveId` + operation. Each operation on a bet
gets its own idempotency key, so reserve, debit, settle, and cancel are independently
idempotent per player.

### Request Fingerprint

```typescript
import { createHash } from "crypto";

function fingerprint(params: Record<string, unknown>): string {
  const sorted = JSON.stringify(params, Object.keys(params).sort());
  return createHash("sha256").update(sorted).digest("hex");
}
```

The fingerprint catches **key reuse with different parameters** — e.g., same reserveId
but different stake amount. This is a programming error on the caller's side and
must be surfaced, not silently ignored.

### Claim/Complete Flow

```
                    ┌──────────────────────────┐
                    │  INSERT ... ON CONFLICT   │
                    │      DO NOTHING           │
                    │      RETURNING *          │
                    └────────────┬─────────────┘
                                 │
                    ┌────────────▼─────────────┐
                    │   Rows returned > 0?      │
                    └─────┬──────────────┬──────┘
                          │ YES          │ NO
                          │              │
               ┌──────────▼──────┐  ┌────▼──────────────────┐
               │  KEY CLAIMED    │  │  SELECT existing row   │
               │  status =       │  └────────┬──────────────┘
               │  'in_progress'  │           │
               │                 │  ┌────────▼──────────────┐
               │  → proceed      │  │  Check status          │
               │    with the     │  ├────────────────────────┤
               │    operation    │  │ completed → replay     │
               └─────────────────┘  │ in_progress → 409     │
                                    │ failed → reclaim?      │
                                    │ fingerprint ≠ → 422   │
                                    └────────────────────────┘

After operation completes:

    UPDATE idempotency_keys
       SET status = 'completed',
           response_code = $3,
           response_body = $4
     WHERE user_id = $1 AND idempotency_key = $2
```

### Interface

```typescript
type ClaimResult =
  | { status: "claimed" }                              // proceed with operation
  | { status: "completed"; response: unknown }         // replay cached response
  | { status: "in_progress" }                          // 409: another request is processing
  | { status: "fingerprint_mismatch" };                // 422: key reused with different params

interface IdempotencyService {
  claim(userId: string, key: string, source: string, fingerprint: string, client: unknown): Promise<ClaimResult>;
  complete(userId: string, key: string, responseCode: number, response: unknown, client: unknown): Promise<void>;
  fail(userId: string, key: string, client: unknown): Promise<void>;
}
```

### Command Flow (Before vs After)

**Before** (naive check/record — race condition):
```
Request A: check(key) → null    → process → record(key, response)
Request B: check(key) → null    → process → record(key, response) ON CONFLICT DO NOTHING
                     ↑ DUPLICATE CHARGE!
```

**After** (Stripe-style claim/complete):
```
Request A: claim(key, fp) → "claimed"       → process → complete(key, response)
Request B: claim(key, fp) → "in_progress"   → 409 Conflict (retry later)
```

The INSERT itself acts as a distributed lock. Only one request can claim a key.

### Edge Cases Handled

| Scenario | Behavior |
|----------|----------|
| First request | `claim` → `"claimed"`, process, `complete` |
| Exact retry (same key + same params) | `claim` → `"completed"`, return cached response |
| Concurrent duplicate | `claim` → `"in_progress"`, return 409 |
| Key reuse with different params | `claim` → `"fingerprint_mismatch"`, return 422 |
| Processor crashes mid-operation | TX rolls back, row stays `in_progress`. Lock timeout (60s) allows reclaim |
| Stale lock reclaim | If `locked_at` older than 60s and status = `in_progress`, new request reclaims via conditional UPDATE |
| Key expired (>24h) | Reaper deletes it, next request treated as new |

### Lock Timeout and Crash Recovery

If a processor crashes after claiming a key but before completing:

1. The PostgreSQL transaction rolls back (key row disappears if same TX)
2. **But** if we claim outside the main TX (Stripe pattern), the key stays `in_progress`
3. After 60s, the next retry can **reclaim** the stale lock:

```sql
UPDATE idempotency_keys
   SET locked_at = now(), status = 'in_progress'
 WHERE key = $1
   AND status IN ('in_progress', 'failed')
   AND locked_at < now() - INTERVAL '60 seconds'
RETURNING *;
```

**Our simplification**: since we claim inside the same transaction that does the work,
a crash means the whole TX rolls back including the claim. The key simply doesn't exist
on retry, and the next request claims fresh. This avoids the complexity of lock
reclamation while still being safe.

### TTL and Cleanup

```sql
-- Run via pg_cron every hour or as a background job
DELETE FROM idempotency_keys
 WHERE expires_at < now()
   AND status != 'in_progress';
```

The partial index `WHERE status != 'in_progress'` on `expires_at` makes this efficient.
Never delete in-flight keys.

---

## Comparison: Before vs After

| Aspect | Before | After (Stripe pattern) |
|--------|--------|------------------------|
| Race condition | Two requests pass check() | INSERT is atomic lock |
| Param mismatch | Silently ignored | SHA-256 fingerprint comparison |
| Concurrent dupes | Both process | Second gets 409 Conflict |
| Response caching | Body only | Status code + body |
| TTL | None (rows grow forever) | 24h expiry + reaper |
| Crash recovery | TX rollback covers it | TX rollback + stale lock reclaim |
| Replay detection | None | `Idempotent-Replayed: true` header |

---

## References

- [Designing Robust APIs with Idempotency — Stripe Blog](https://stripe.com/blog/idempotency)
- [Implementing Stripe-like Idempotency Keys in Postgres — Brandur Leach](https://brandur.org/idempotency-keys)
- [rocket-rides-atomic — GitHub](https://github.com/brandur/rocket-rides-atomic)
- [MercadoPago Mandatory Idempotency (Jan 2023)](https://www.mercadopago.com.ar/developers/en/news/2023/01/04/Idempotency-key-usage-will-be-mandatory)
- [Design an Idempotency Key Store for Distributed Payment APIs](https://chiraghasija.cc/posts/design-idempotency-key-store-payment-apis-system-design/)
