# Gestión de Riesgo en Apuestas Deportivas

## Resumen del Problema

Un proveedor de apuestas deportivas envía solicitudes de apuesta a nuestro servicio. Actualmente se acepta toda apuesta con saldo disponible. Se necesita un **motor de riesgo** que decida en tiempo real si aceptar o rechazar una apuesta, mantenga saldos consistentes bajo concurrencia (1,000 req/s), maneje reintentos y mensajes fuera de orden, y sobreviva a caídas — todo con p99 < 300ms.

### Restricciones del Proveedor

| Comportamiento | Detalle |
|----------------|---------|
| Concurrencia | +1,000 req/s en partidos grandes. Varias del mismo jugador en el mismo ms |
| Reintentos | Reenvía si no hay respuesta en 2s, o tras reinicio del servicio |
| Resultados fuera de orden | Hasta 20,000 resultados/min. Un settle puede llegar antes del debit |

### Condiciones de Reprobación Automática

- Cobro duplicado
- Saldo negativo
- Incumplimiento de regla de riesgo detectado en tráfico de revisión

---

## Tech Stack

### Frontend (alineado con el stack de CASHBET)

| Tecnología | Uso |
|------------|-----|
| **Next.js 15** | Framework full-stack con React Server Components, SSR/SSG, API Routes |
| **React 19** | UI del Player Front, Simulador y Back Office |
| **TypeScript** | Tipado estricto en todo el proyecto |
| **Tailwind CSS v4** | Estilos utilitarios con CSS variables, dark mode nativo |
| **Montserrat** | Tipografía principal (variable font, igual que CASHBET) |
| **Lucide React** | Iconos SVG consistentes con CASHBET |
| **TanStack Query** | Cache y sincronización de estado del servidor |
| **Recharts** | Gráficas de actividad y riesgo en el Back Office |
| **Sanity CMS** | Gestión de contenido (opcional, como CASHBET) |

### Backend (Next.js API Routes + Fastify)

| Tecnología | Uso |
|------------|-----|
| **Next.js API Routes** | Endpoints del Back Office y Admin API |
| **Fastify** | Servidor dedicado para las 4 operaciones del proveedor (hot path, p99 < 300ms) |
| **node-postgres (pg)** | Driver PostgreSQL directo (sin ORM en el hot path) |
| **Drizzle ORM** | Migraciones, queries del back office, y operaciones no críticas |
| **Zod** | Validación de payloads de entrada |
| **pino** | Logging estructurado de alto rendimiento |

Justificación de la arquitectura dual: Next.js API Routes para el back office (donde la latencia no es crítica) y Fastify standalone para las operaciones del proveedor (reserve, debit, settle, cancel) donde se necesita p99 < 300ms a 1,000 req/s.

### Base de Datos

| Tecnología | Uso |
|------------|-----|
| **PostgreSQL (Amplify Serverless)** | Base de datos principal — transacciones ACID, row-level locking |

Justificación: PostgreSQL ofrece `SELECT ... FOR UPDATE`, constraints `CHECK (balance >= 0)`, índices parciales y JSONB. Es la opción más sólida para consistencia financiera. Amplify Gen 3 lo incluye en el free tier.

### Monorepo

| Tecnología | Uso |
|------------|-----|
| **Turborepo** | Orquestación de builds, cache inteligente, ejecución paralela de tasks |
| **pnpm workspaces** | Gestión de dependencias entre packages y apps |

### Infraestructura y Deploy

| Tecnología | Uso |
|------------|-----|
| **AWS Amplify Gen 3** | Hosting de las 3 apps Next.js + PostgreSQL serverless + CI/CD |
| **Docker + Docker Compose** | Desarrollo local (PostgreSQL + Fastify) |
| **GitHub** | Repositorio + CI/CD automático via Amplify |

### Observabilidad (alineado con CASHBET)

| Tecnología | Uso |
|------------|-----|
| **Sentry** | Error tracking + performance monitoring (free tier: 5K errors/mes). Mismo tool que CASHBET |
| **pino** | Logging estructurado de alto rendimiento (ya incluido en backend) |

Sentry se integra nativamente con Next.js (`@sentry/nextjs`) y Fastify (`@sentry/node`). Captura errores, tracebacks, y métricas de performance automáticamente.

### Testing y Carga

| Tecnología | Uso |
|------------|-----|
| **Vitest** | Tests unitarios y de integración |
| **Playwright** | Tests E2E (misma herramienta estándar para Next.js) |
| **React Testing Library** | Tests de componentes (data-testid, como CASHBET) |
| **k6 (Grafana)** | Pruebas de carga: simular 1,000 req/s y medir p99 |
| **Testcontainers** | PostgreSQL efímero para tests de integración |

---

## Domain-Driven Design (DDD)

### Bounded Contexts

| Contexto | Tipo | Responsabilidad |
|----------|------|----------------|
| **Wallet** | Core Domain | Balance del jugador, reservas, liquidaciones, transacciones |
| **Betting** | Core Domain | Ciclo de vida de apuestas, selecciones, estado, parlays |
| **Risk** | Core Domain | Evaluación de riesgo, señales, políticas, scoring, niveles |
| **Sports** | Supporting | Eventos deportivos, mercados, cuotas, resultados |
| **Player** | Supporting | Perfiles, KYC, actividad |
| **Backoffice** | Generic | Admin, reglas, auditoría, reportes |

### Capas DDD (Gateway Server)

```
Interfaces (HTTP)  →  Application (Commands/Queries)  →  Domain (Puro)  →  Infrastructure (PG)
```

| Capa | Contenido | Depende de |
|------|-----------|-----------|
| **Domain** | Entities, Value Objects, Aggregates, Domain Events, Policies | Nada (lógica pura) |
| **Application** | Commands (CQRS write), Queries (read), Event Handlers | Domain |
| **Infrastructure** | PG Repositories, Event Bus, Config | Domain (implementa interfaces) |
| **Interfaces** | Fastify routes, Zod schemas, Middleware, DI Container | Application |

### Estructura del Gateway (DDD)

```
server/gateway/src/
├── domain/
│   ├── wallet/
│   │   ├── entities/player-wallet.ts       (Aggregate Root)
│   │   ├── value-objects/money.ts           (amount + currency, inmutable)
│   │   ├── events/                          (BalanceReserved, BalanceSettled, BalanceReleased)
│   │   ├── repositories/wallet-repository.ts (interface)
│   │   └── errors.ts                        (InsufficientFunds, WalletNotFound)
│   │
│   ├── betting/
│   │   ├── entities/bet.ts                  (Aggregate Root)
│   │   ├── entities/bet-selection.ts        (Entity dentro del aggregate)
│   │   ├── value-objects/reserve-id.ts      (idempotency key)
│   │   ├── value-objects/bet-status.ts      (state machine con transiciones válidas)
│   │   ├── value-objects/odds.ts            (>= 1.0)
│   │   ├── events/                          (BetPlaced, BetConfirmed, BetWon, BetLost, BetCancelled)
│   │   ├── repositories/bet-repository.ts   (interface)
│   │   └── errors.ts
│   │
│   ├── risk/
│   │   ├── entities/risk-profile.ts         (Aggregate Root — por jugador)
│   │   ├── entities/risk-rule.ts            (Entity configurable)
│   │   ├── value-objects/risk-level.ts      (LOW|MEDIUM|HIGH|BLOCKED + fromScore)
│   │   ├── value-objects/risk-score.ts      (0-100, con decay y signal points)
│   │   ├── value-objects/signal.ts          (code + severity + details)
│   │   ├── policies/                        (8 políticas: MaxStake, Velocity, etc.)
│   │   ├── services/risk-evaluator.ts       (Domain Service — ejecuta todas las políticas)
│   │   ├── events/                          (RiskEvaluated, RiskLevelChanged)
│   │   └── repositories/risk-repository.ts
│   │
│   ├── sports/
│   │   ├── entities/                        (SportEvent, Market, Selection)
│   │   └── value-objects/                   (EventStatus, MarketStatus)
│   │
│   └── shared/
│       ├── aggregate-root.ts                (base con domain events)
│       ├── entity.ts                        (identidad por ID)
│       ├── value-object.ts                  (comparación por valor)
│       ├── domain-event.ts                  (name + occurredAt + payload)
│       └── result.ts                        (Result<T, E> para error handling)
│
├── application/
│   ├── commands/
│   │   ├── reserve-bet.command.ts           (orquesta: risk → wallet → bet)
│   │   ├── confirm-bet.command.ts           (debit)
│   │   ├── settle-bet.command.ts            (settle win/loss)
│   │   └── cancel-bet.command.ts
│   ├── queries/                             (CQRS reads para backoffice)
│   ├── event-handlers/                      (async: recalcular risk score, etc.)
│   └── services/idempotency.service.ts      (interface)
│
├── infrastructure/
│   ├── persistence/
│   │   ├── pg-wallet.repository.ts          (implementa WalletRepository)
│   │   ├── pg-bet.repository.ts             (implementa BetRepository)
│   │   └── pg-idempotency.store.ts
│   ├── messaging/event-bus.ts               (InMemoryEventBus, swappable por SQS)
│   └── config/database.ts
│
├── interfaces/
│   ├── http/
│   │   ├── routes/                          (reserve, debit, settle, cancel, health)
│   │   ├── schemas/                         (Zod validation)
│   │   └── middleware/                      (error-handler, request-logger)
│   └── container.ts                         (Dependency Injection)
│
└── index.ts                                 (Bootstrap)
```

### Aggregates y Reglas de Consistencia

```
Bet (Aggregate Root)
├── BetSelection[]        ← no existe sin Bet
├── ReserveId             ← identidad + idempotencia
└── BetStatus             ← state machine:
                             reserved → debited → won/lost
                             reserved → cancelled
                             reserved/debited → won/lost (out-of-order settle)

PlayerWallet (Aggregate Root)
├── Money (balance)       ← CHECK >= 0 en DB
└── emite domain events   ← BalanceReserved, BalanceSettled, BalanceReleased

RiskProfile (Aggregate Root)
├── RiskLevel             ← derivado de RiskScore
├── RiskScore             ← 0-100, decay temporal
└── emite events          ← RiskLevelChanged cuando cruza umbral
```

### Flujo del Command `reserve` (DDD + Stripe Idempotency)

```
HTTP POST /api/reserve { source, playerId, reserveId, ... }
  │
  ├─ Zod valida el schema
  ├─ ReserveBetCommand.execute()
  │   │
  │   ├─ ReserveId.create() ← Value Object valida formato
  │   ├─ fingerprint(request) ← SHA-256 del body
  │   │
  │   ├─ BEGIN TRANSACTION
  │   │   ├─ IdempotencyService.claim(playerId, key, source, fp)
  │   │   │   ├─ "completed"  → retorna cached response (replay)
  │   │   │   ├─ "in_progress" → 409 Conflict (concurrent duplicate)
  │   │   │   ├─ "fingerprint_mismatch" → 422 (key reuse, params distintos)
  │   │   │   └─ "claimed" → continúa ↓
  │   │   │
  │   │   ├─ WalletRepo.findByPlayerIdForUpdate() ← SELECT FOR UPDATE
  │   │   ├─ RiskRepo.findActiveRules() ← cached en memoria
  │   │   ├─ BetRepo.recentStakes/exposure/winLoss() ← contexto
  │   │   │
  │   │   ├─ RiskEvaluator.evaluate(ctx, rules) ← Domain Service
  │   │   │   ├─ MaxStakePolicy.evaluate()
  │   │   │   ├─ VelocityPolicy.evaluate()
  │   │   │   ├─ ... (8 políticas)
  │   │   │   └─ return { accepted, signals, reason }
  │   │   │
  │   │   ├─ if rejected → Bet.reject() ← Aggregate method
  │   │   ├─ if accepted:
  │   │   │   ├─ PlayerWallet.reserve(money) ← Aggregate method
  │   │   │   ├─ Bet.place(selections) ← Aggregate method
  │   │   │   └─ domain events queued internally
  │   │   │
  │   │   ├─ BetRepo.save()
  │   │   ├─ WalletRepo.save()
  │   │   ├─ IdempotencyService.complete(playerId, key, 200, response)
  │   │   └─ COMMIT
  │   │
  │   └─ EventBus.publish(events) ← async, post-commit
  │       ├─ OnBetPlaced → recalculate risk score
  │       └─ OnRiskLevelChanged → notify backoffice
  │
  └─ HTTP 200 { status, reserveId, reason?, signals? }
```

---

## Modelo de Dominio

### Modelo de Saldo del Jugador

Campo único `balance` en el jugador, modificado atómicamente:

| Operación | Efecto en Balance |
|-----------|-------------------|
| **reserve** (aceptada) | `balance -= stake` |
| **debit** | Sin cambio (ya deducido) |
| **settle** (gana) | `balance += payout` |
| **settle** (pierde) | Sin cambio |
| **cancel** | `balance += stake` |

Se deduce en `reserve` (no en `debit`) para prevenir sobre-compromiso entre ambas operaciones.

---

## Operaciones del Proveedor

### 1. `reserve` — Camino crítico

```
1. Zod valida: { source, playerId, reserveId, stake, ... }
2. Fingerprint: SHA-256 del request body

3. BEGIN TRANSACTION
   → claim(playerId, key, source, fingerprint)
   → Si "completed": retornar respuesta cacheada
   → Si "in_progress": 409 Conflict
   → Si "fingerprint_mismatch": 422 Error
   → Si "claimed": continuar ↓

4. SELECT player FOR UPDATE (lock de fila)

5. Verificar: balance >= stake
   → Si no: REJECT (fondos insuficientes)

6. Ejecutar Motor de Riesgo (en memoria):
   a. Stake máximo por apuesta (según nivel)
   b. Exposición máxima por evento
   c. Exposición total pendiente
   d. Velocidad (apuestas/minuto)
   e. Escalamiento de stakes
   f. Límites de apuesta en vivo
   g. Pago potencial máximo
   h. Anomalía en tasa de victorias

7. Si hay señal CRÍTICA → REJECT
   Almacenar señales + razón de decisión

8. Si ACEPTADA:
   → balance -= stake
   → Crear bet (status=RESERVED)

9. complete(playerId, key, 200, response)
10. COMMIT
11. Async: recalcular risk_score → actualizar risk_level
```

### 2. `debit` — Confirmación

```
1. claim(playerId, key, source, fingerprint)
2. Buscar bet por reserveId, verificar status ∈ {RESERVED}
3. Actualizar status → DEBITED
4. complete(playerId, key, 200, response)
5. COMMIT
```

### 3. `settle` — Resultado + pago

```
1. claim(playerId, key, source, fingerprint)
2. Buscar bet por reserveId, verificar status ∈ {RESERVED, DEBITED}
   (maneja fuera de orden: settle antes que debit)
3. SELECT player FOR UPDATE (lock de fila)
4. Si gana: balance += payout
5. Actualizar bet status → WON o LOST
6. complete(playerId, key, 200, response)
7. COMMIT
```

### 4. `cancel` — Reversión

```
1. claim(playerId, key, source, fingerprint)
2. Buscar bet, verificar status ∈ {RESERVED, DEBITED}
3. SELECT player FOR UPDATE (lock de fila)
4. balance += stake (devolver fondos)
5. Actualizar bet status → CANCELLED
6. complete(playerId, key, 200, response)
7. COMMIT
```

---

## Estrategia de Idempotencia (Stripe Pattern)

> Diseño basado en [Brandur Leach (Stripe)](https://brandur.org/idempotency-keys) y
> [rocket-rides-atomic](https://github.com/brandur/rocket-rides-atomic).
> Ver `docs/idempotency_design_feature.md` para detalles completos.

### Tabla `idempotency_keys`

```sql
CREATE TABLE idempotency_keys (
    user_id         VARCHAR(50)  NOT NULL,     -- jugador (dueño de la operación)
    idempotency_key VARCHAR(200) NOT NULL,     -- clave por operación
    source          VARCHAR(50)  NOT NULL,     -- proveedor que originó el request
    fingerprint     CHAR(64)     NOT NULL,     -- SHA-256 del request body
    status          VARCHAR(12)  NOT NULL DEFAULT 'in_progress',
    locked_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    response_code   SMALLINT,
    response_body   JSONB,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at      TIMESTAMPTZ  NOT NULL DEFAULT now() + INTERVAL '24 hours',

    PRIMARY KEY (user_id, idempotency_key),
    CONSTRAINT status_values CHECK (status IN ('in_progress', 'completed', 'failed'))
);

CREATE INDEX idx_idempotency_expires ON idempotency_keys (expires_at);
CREATE INDEX idx_idempotency_source ON idempotency_keys (source);
```

### Modelo de Propiedad

| Columna | Significado | Ejemplo |
|---------|-------------|---------|
| `user_id` (PK) | Jugador dueño de la operación | `player-001` |
| `idempotency_key` (PK) | Identificador de operación | `reserve:bet-xyz:reserve` |
| `source` | Proveedor/partner que envió el request | `pragmatic`, `evolution`, `simulator` |
| `fingerprint` | SHA-256 del body para detectar key reuse con params distintos | `a3f2...` |

Sigue el patrón `(user_id, idempotency_key)` de Stripe. El `source` es metadata de auditoría
para trazabilidad por proveedor.

### Patrón Claim/Complete (vs Check/Record)

El patrón anterior (`check` → proceso → `record`) tenía una **race condition**:
dos requests concurrentes pasan el `check` antes de que alguno haga `record`.

El patrón Stripe usa el **INSERT como lock atómico**:

```
Request A: claim(key) → "claimed"       → procesa → complete(key, response)
Request B: claim(key) → "in_progress"   → 409 Conflict (retry later)
```

```sql
-- El INSERT es el lock: solo un request puede reclamar la key
INSERT INTO idempotency_keys (user_id, idempotency_key, source, fingerprint, ...)
VALUES ($1, $2, $3, $4, ...)
ON CONFLICT (user_id, idempotency_key) DO NOTHING
RETURNING idempotency_key;

-- Si 0 rows → la key ya existe → SELECT para obtener estado
```

### Respuestas por Estado

| Estado del key | Respuesta HTTP | Acción |
|----------------|---------------|--------|
| `claimed` (nuevo) | Procede normalmente | Ejecutar operación + `complete()` |
| `completed` (replay) | 200 + response cacheada | Retornar inmediatamente |
| `in_progress` (concurrent) | 409 Conflict | El caller reintenta |
| `fingerprint_mismatch` | 422 Unprocessable | Misma key, params distintos = error |
| `failed` + lock expirado | Reclaim → procede | Lock stale (>60s), otro request retoma |

### Claves por Operación

| Operación | user_id | key | source |
|-----------|---------|-----|--------|
| reserve | `player-001` | `reserve:{reserveId}:reserve` | `pragmatic` |
| debit | `player-001` | `reserve:{reserveId}:debit` | `pragmatic` |
| settle | `player-001` | `reserve:{reserveId}:settle` | `pragmatic` |
| cancel | `player-001` | `reserve:{reserveId}:cancel` | `pragmatic` |

### TTL y Limpieza

- Keys expiran a las **24 horas** (`expires_at`)
- Job periódico (pg_cron o background worker): `DELETE WHERE expires_at < now() AND status != 'in_progress'`
- Nunca se eliminan keys en estado `in_progress` (podría haber un request activo)

---

## Motor de Riesgo

### Niveles de Riesgo

| Nivel | Color | Comportamiento |
|-------|-------|----------------|
| **LOW** | Verde | Límites normales, todos los mercados abiertos |
| **MEDIUM** | Amarillo | Límites reducidos, monitoreo reforzado |
| **HIGH** | Rojo | Límites mínimos, apuestas en vivo restringidas |
| **BLOCKED** | Negro | Todas las apuestas rechazadas |

### Señales de Riesgo

| Señal | Qué detecta | Severidad |
|-------|-------------|-----------|
| `VELOCITY` | >N apuestas en ventana de tiempo | Warning / Critical |
| `STAKE_ESCALATION` | Stake creciendo >X% sobre últimas N apuestas | Warning |
| `EVENT_CONCENTRATION` | Exposición en un solo evento > límite | Critical |
| `TOTAL_EXPOSURE` | Total de apuestas pendientes > límite | Critical |
| `MAX_STAKE` | Apuesta individual excede límite del nivel | Critical |
| `MAX_PAYOUT` | Pago potencial excede límite | Critical |
| `LIVE_BET_LIMIT` | Stake en apuesta en vivo excede límite del nivel | Critical |
| `WIN_RATE_ANOMALY` | Tasa de victorias sobre últimas N apuestas > umbral | Warning |

**Regla de decisión**: Cualquier señal `Critical` → **REJECT**. Los warnings se registran pero no bloquean.

### Reglas Configurables (valores por defecto)

| Regla | LOW | MEDIUM | HIGH |
|-------|-----|--------|------|
| Stake máximo/apuesta | $500 | $200 | $50 |
| Exposición máxima/evento | $1,000 | $400 | $100 |
| Exposición total máxima | $5,000 | $2,000 | $500 |
| Apuestas máximas/minuto | 15 | 10 | 5 |
| Stake máximo en vivo | $300 | $100 | $25 |
| Pago potencial máximo | $10,000 | $4,000 | $1,000 |

### Score de Riesgo y Transiciones de Nivel

```
score += puntos por tipo de señal:
  VELOCITY             → +10
  STAKE_ESCALATION     → +8
  WIN_RATE_ANOMALY     → +15
  EVENT_CONCENTRATION  → +5 (por ocurrencia)

Umbrales de nivel:
  0-19   → LOW
  20-49  → MEDIUM
  50-79  → HIGH
  80+    → BLOCKED

El score decae con el tiempo (-1 punto/hora de inactividad).
El operador puede sobreescribir el nivel manualmente desde el Back Office.
```

---

## Concurrencia y Garantías de Consistencia

| Amenaza | Solución |
|---------|----------|
| Dos apuestas del mismo jugador en el mismo ms | `SELECT ... FOR UPDATE` serializa por fila del jugador |
| Reintento del proveedor (mismo reserveId) | Lookup de idempotencia, retorna respuesta cacheada |
| Caída a mitad de operación | La transacción de BD hace rollback, estado consistente al reiniciar |
| Settle llega antes que debit | Se acepta settle para bets en RESERVED o DEBITED |
| Saldo negativo | Constraint `CHECK (balance >= 0)` en BD |
| Ráfaga de 20K resultados/min | Settle/cancel no requieren evaluación de riesgo — camino rápido |

---

## Esquema de Base de Datos

```sql
-- Jugadores
CREATE TABLE players (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_id     VARCHAR(50) UNIQUE NOT NULL,
    name            VARCHAR(100) NOT NULL,
    balance         DECIMAL(15,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
    risk_level      VARCHAR(10) NOT NULL DEFAULT 'LOW',
    risk_score      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

-- Eventos deportivos
CREATE TABLE events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_id     VARCHAR(50) UNIQUE NOT NULL,
    name            VARCHAR(200) NOT NULL,
    home_team       VARCHAR(100),
    away_team       VARCHAR(100),
    status          VARCHAR(20) NOT NULL DEFAULT 'upcoming',
    start_time      TIMESTAMPTZ
);

-- Mercados
CREATE TABLE markets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id        UUID REFERENCES events(id),
    name            VARCHAR(100) NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'open'
);

-- Selecciones
CREATE TABLE selections (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_id       UUID REFERENCES markets(id),
    name            VARCHAR(100) NOT NULL,
    odds            DECIMAL(10,2) NOT NULL,
    is_live         BOOLEAN DEFAULT false,
    result          VARCHAR(10)
);

-- Apuestas
CREATE TABLE bets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reserve_id      VARCHAR(50) UNIQUE NOT NULL,
    player_id       UUID REFERENCES players(id),
    stake           DECIMAL(15,2) NOT NULL,
    potential_payout DECIMAL(15,2) NOT NULL,
    currency        VARCHAR(3) NOT NULL DEFAULT 'USD',
    status          VARCHAR(20) NOT NULL DEFAULT 'reserved',
    decision_reason TEXT,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

-- Selecciones de cada apuesta
CREATE TABLE bet_selections (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bet_id          UUID REFERENCES bets(id),
    event_id        VARCHAR(50) NOT NULL,
    market_name     VARCHAR(100) NOT NULL,
    selection_name  VARCHAR(100),
    odds            DECIMAL(10,2) NOT NULL,
    is_live         BOOLEAN DEFAULT false
);

-- Ledger de transacciones (append-only)
CREATE TABLE transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key VARCHAR(100) UNIQUE NOT NULL,
    player_id       UUID REFERENCES players(id),
    bet_id          UUID REFERENCES bets(id),
    type            VARCHAR(20) NOT NULL,
    amount          DECIMAL(15,2) NOT NULL,
    balance_after   DECIMAL(15,2) NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT now()
);

-- Señales de riesgo
CREATE TABLE risk_signals (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bet_id          UUID REFERENCES bets(id),
    player_id       UUID REFERENCES players(id),
    signal_code     VARCHAR(30) NOT NULL,
    severity        VARCHAR(10) NOT NULL,
    details         JSONB,
    created_at      TIMESTAMPTZ DEFAULT now()
);

-- Reglas de riesgo configurables
CREATE TABLE risk_rules (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(50) UNIQUE NOT NULL,
    name            VARCHAR(100) NOT NULL,
    description     TEXT,
    risk_level      VARCHAR(10) NOT NULL,
    value           DECIMAL(15,2) NOT NULL,
    is_active       BOOLEAN DEFAULT true,
    updated_at      TIMESTAMPTZ DEFAULT now()
);

-- Historial de cambios de reglas
CREATE TABLE rule_change_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_id         UUID REFERENCES risk_rules(id),
    old_value       DECIMAL(15,2),
    new_value       DECIMAL(15,2),
    changed_by      VARCHAR(100),
    changed_at      TIMESTAMPTZ DEFAULT now()
);

-- Idempotency keys (Stripe pattern: claim/complete)
CREATE TABLE idempotency_keys (
    user_id         VARCHAR(50)  NOT NULL,
    idempotency_key VARCHAR(200) NOT NULL,
    source          VARCHAR(50)  NOT NULL,
    fingerprint     CHAR(64)     NOT NULL,
    status          VARCHAR(12)  NOT NULL DEFAULT 'in_progress',
    locked_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    response_code   SMALLINT,
    response_body   JSONB,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    expires_at      TIMESTAMPTZ  NOT NULL DEFAULT now() + INTERVAL '24 hours',
    PRIMARY KEY (user_id, idempotency_key),
    CONSTRAINT status_values CHECK (status IN ('in_progress', 'completed', 'failed'))
);

-- Indices clave
CREATE INDEX idx_bets_player_status ON bets(player_id, status);
CREATE INDEX idx_bets_player_created ON bets(player_id, created_at);
CREATE INDEX idx_transactions_player ON transactions(player_id);
CREATE INDEX idx_risk_signals_player ON risk_signals(player_id);
CREATE INDEX idx_risk_signals_bet ON risk_signals(bet_id);
CREATE INDEX idx_idempotency_expires ON idempotency_keys(expires_at);
CREATE INDEX idx_idempotency_source ON idempotency_keys(source);
```

---

## Estructura del Proyecto (Monorepo con Turborepo)

```
cashbet-risk/
├── apps/
│   ├── sports/              ← Next.js — Player Front
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx           (listado de partidos)
│   │   │   ├── match/[id]/        (detalle + mercados + bet slip)
│   │   │   └── account/           (saldo, historial de apuestas)
│   │   ├── components/
│   │   ├── next.config.ts
│   │   └── package.json
│   │
│   ├── backoffice/          ← Next.js — Admin Panel
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx           (dashboard: métricas, alertas)
│   │   │   ├── players/           (lista, detalle, risk level)
│   │   │   ├── bets/              (historial, decisiones, señales)
│   │   │   ├── rules/             (editor de reglas + historial)
│   │   │   └── api/               (API Routes para admin queries)
│   │   ├── components/
│   │   ├── next.config.ts
│   │   └── package.json
│   │
│   └── simulator/           ← Next.js — Generador de Actividad
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx           (panel de control del simulador)
│       │   └── api/               (API Routes para controlar bots)
│       ├── lib/
│       │   └── bot-engine.ts      (lógica de generación de apuestas)
│       ├── next.config.ts
│       └── package.json
│
├── packages/
│   ├── ui/                  ← Componentes compartidos (CASHBET design system)
│   │   ├── src/
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── table.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── chart.tsx
│   │   │   └── theme/
│   │   │       ├── colors.ts      (palette CASHBET: #0f1328, etc.)
│   │   │       ├── fonts.ts       (Montserrat config)
│   │   │       └── tokens.ts      (spacing, radii, shadows)
│   │   ├── tailwind.config.ts
│   │   └── package.json
│   │
│   ├── db/                  ← Schema, migraciones, client
│   │   ├── src/
│   │   │   ├── schema.ts         (Drizzle schema: players, bets, etc.)
│   │   │   ├── client.ts         (connection pool)
│   │   │   ├── queries/          (queries reutilizables)
│   │   │   └── migrations/
│   │   ├── drizzle.config.ts
│   │   └── package.json
│   │
│   ├── risk-engine/         ← Lógica de evaluación de riesgo
│   │   ├── src/
│   │   │   ├── evaluator.ts      (evalúa señales contra reglas)
│   │   │   ├── signals/          (cada señal: velocity, stake, etc.)
│   │   │   ├── score.ts          (cálculo de risk score)
│   │   │   └── types.ts
│   │   └── package.json
│   │
│   └── types/               ← TypeScript types compartidos
│       ├── src/
│       │   ├── player.ts
│       │   ├── bet.ts
│       │   ├── transaction.ts
│       │   ├── risk.ts
│       │   └── provider.ts       (request/response del proveedor)
│       └── package.json
│
├── server/
│   └── gateway/        ← Fastify standalone (hot path)
│       ├── src/
│       │   ├── index.ts          (server bootstrap)
│       │   ├── routes/
│       │   │   ├── reserve.ts
│       │   │   ├── debit.ts
│       │   │   ├── settle.ts
│       │   │   └── cancel.ts
│       │   ├── services/
│       │   │   ├── wallet.ts     (balance mutations)
│       │   │   └── idempotency.ts
│       │   └── plugins/
│       │       ├── db.ts         (pg pool plugin)
│       │       └── logger.ts     (pino config)
│       ├── Dockerfile
│       └── package.json
│
├── tests/
│   ├── e2e/                 ← Playwright E2E tests
│   │   ├── sports.spec.ts
│   │   ├── backoffice.spec.ts
│   │   └── simulator.spec.ts
│   ├── load/                ← k6 load tests
│   │   ├── reserve-load.js
│   │   └── full-flow.js
│   └── playwright.config.ts
│
├── turbo.json               ← Turborepo pipeline config
├── pnpm-workspace.yaml
├── package.json
├── docker-compose.yml       ← PostgreSQL + Fastify para dev local
├── .github/
│   └── workflows/
│       └── ci.yml           ← GitHub Actions: lint, test, type-check
└── docs/
    └── DESIGN.md
```

### Apps — Responsabilidades

| App | Dominio | Audiencia | Contenido |
|-----|---------|-----------|-----------|
| **sports** | `sports.cashbet-risk.com` | Jugadores | Partidos, cuotas, bet slip, saldo, historial |
| **backoffice** | `admin.cashbet-risk.com` | Operadores | Dashboard, jugadores, reglas, señales, auditoría |
| **simulator** | `sim.cashbet-risk.com` | QA / Demo | Configurar bots, generar carga, ver actividad |

Justificación de la separación:
- **Seguridad**: Admin aislado del front de jugadores, dominio separado
- **Deploy independiente**: Un bug en admin no afecta al player front
- **Bundle optimizado**: Cada app solo carga lo que necesita
- **Escalado**: Player front puede escalar sin arrastrar admin

### Packages — Código Compartido

| Package | Qué contiene | Usado por |
|---------|-------------|-----------|
| `@cashbet/ui` | Componentes, theme tokens, Montserrat, Lucide | sports, backoffice, simulator |
| `@cashbet/db` | Drizzle schema, connection pool, queries | backoffice, simulator, server |
| `@cashbet/risk-engine` | Señales, evaluador, score calculator | server (write), backoffice (read) |
| `@cashbet/types` | Interfaces TypeScript compartidas | Todo |

## Arquitectura de Componentes

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│    sports    │  │  simulator   │  │  backoffice  │
│  (Next.js)   │  │  (Next.js)   │  │  (Next.js)   │
│              │  │              │  │              │
│ sports.      │  │ sim.         │  │ admin.       │
│ cashbet-risk  │  │ cashbet-risk  │  │ cashbet-risk  │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                 │                  │
       │    ┌────────────┘                  │
       │    │    ┌──────────────────────────┘
       │    │    │
       ▼    ▼    ▼         Shared Packages
  ┌─────────────────────────────────────────────┐
  │  @cashbet/ui  │  @cashbet/types               │
  └─────────────────────────────────────────────┘
       │    │    │
       ▼    ▼    ▼
  ┌──────────────────────────────────────────────┐
  │         Fastify API Server (hot path)        │
  │         server/gateway                  │
  │                                              │
  │  ┌───────────┐ ┌──────────┐ ┌────────────┐  │
  │  │  Wallet   │ │   Risk   │ │Idempotency │  │
  │  │  Manager  │ │  Engine  │ │   Store    │  │
  │  └───────────┘ └──────────┘ └────────────┘  │
  │                                              │
  │  @cashbet/db  │  @cashbet/risk-engine          │
  └──────────────────────┬───────────────────────┘
                         │
                  ┌──────▼──────┐
                  │ PostgreSQL  │
                  │  (Amplify)  │
                  └─────────────┘
```

### Deploy en AWS (Producción — Amplify Gen 3)

```
                     ┌─────────────┐
                     │  Route 53   │
                     └──────┬──────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
    ┌─────────▼──┐  ┌──────▼───┐  ┌──────▼──────┐
    │ CloudFront │  │CloudFront│  │ CloudFront  │
    │  sports    │  │   sim    │  │   admin     │
    └─────────┬──┘  └──────┬───┘  └──────┬──────┘
              │            │             │
  ┌───────────▼──┐  ┌──────▼───┐  ┌─────▼────────┐
  │ Amplify App 1│  │Amplify 2 │  │ Amplify App 3│
  │   sports/    │  │simulator/│  │  backoffice/ │
  │  (Next.js)   │  │(Next.js) │  │  (Next.js)   │
  └──────────────┘  └──────────┘  └──────────────┘
              │            │             │
              └────────────┼─────────────┘
                           │
                    ┌──────▼──────┐
                    │ PostgreSQL  │
                    │  (Amplify)  │
                    └─────────────┘
```

3 Amplify Apps independientes, misma base de datos PostgreSQL compartida.
Cada app tiene su propio dominio, CloudFront y CI/CD.
Free tier soporta hasta 25 apps — solo usamos 3.

### Turborepo Pipeline

```jsonc
// turbo.json
{
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "dist/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {},
    "type-check": {},
    "test": {
      "dependsOn": ["^build"]
    },
    "test:e2e": {
      "dependsOn": ["build"]
    }
  }
}
```

### CI/CD Pipeline (GitHub Actions)

```
Push to main
  │
  ├── pnpm install (cached)
  ├── turbo lint          ← ESLint en todas las apps y packages
  ├── turbo type-check    ← tsc --noEmit
  ├── turbo test          ← Vitest unit + integration
  │
  ├── turbo build         ← Build de las 3 apps + packages
  │
  ├── Amplify deploy sports/
  ├── Amplify deploy backoffice/
  └── Amplify deploy simulator/
```

---

## Decisiones de Diseño y Justificaciones

| Decisión | Justificación |
|----------|---------------|
| Monorepo con Turborepo | Código compartido sin duplicación, builds paralelos, cache inteligente, deploy independiente por app |
| 3 apps separadas (sports, backoffice, simulator) | Seguridad (admin aislado), deploy independiente, bundles optimizados, escalado separado |
| pnpm workspaces | Más rápido que npm/yarn, deduplicación estricta, soporte nativo de monorepo |
| Deducir saldo en `reserve` (no en `debit`) | Previene sobre-compromiso entre reserve y debit |
| Next.js (mismo stack que CASHBET) | SSR/SSG, React Server Components, API Routes para admin, consistencia visual con CASHBET |
| Fastify standalone para hot path | 2-3x más rápido que Next.js API Routes, schema validation nativa, dedicado a las 4 ops del proveedor |
| Montserrat + Lucide React | Tipografía e iconos idénticos a CASHBET para consistencia de marca |
| Tailwind CSS v4 con CSS variables | Dark mode nativo, misma convención de clases que CASHBET |
| pg directo en hot path, Drizzle para admin | Máximo rendimiento en operaciones críticas, productividad en las demás |
| Reglas de riesgo en memoria, refresh periódico | Evita queries extra en el camino crítico (meta p99) |
| Row-level locking sobre optimistic locking | Más simple, determinístico, sin loops de reintento bajo contención |
| PostgreSQL único sobre event sourcing | Suficiente para 1K req/s, dramáticamente más simple |
| Ledger append-only de transacciones | Auditoría completa, se puede reconstruir el saldo en cualquier punto |
| Score numérico para niveles de riesgo | Escalamiento automático con posibilidad de override manual |
| Vitest + Playwright + React Testing Library | Stack de testing alineado con CASHBET (data-testid), E2E nativo para Next.js |
| AWS Amplify Gen 3 (3 apps) | Cada app deploya independiente, misma DB, free tier soporta 25 apps |

---

## Costo Estimado en AWS

### Plan Basic — Free Tier ($0/mes)

Ref: https://aws.amazon.com/amplify/pricing/

| Recurso | Incluido en Free Tier |
|---------|----------------------|
| Apps | 25 apps, 2 environments c/u |
| Backends | 2 backends, 10 branches |
| Hosting compute | 5 vCPU-hrs, 400 GB-hrs memoria |
| Backend compute | 100 BCU-hrs |
| PostgreSQL serverless | 1 GB storage por backend |
| Data transfer | 100 GB, 1M requests |
| Seguridad | AWS WAF + Shield Standard |
| **Costo** | **$0/mes** |

Para la prueba técnica, el free tier cubre completamente hosting, compute y PostgreSQL.

### Producción — Planes de pago

| Plan | Apps | Backend Compute | DB Storage | Transfer | Costo |
|------|------|----------------|------------|----------|-------|
| **Pro** | 50 apps, 5 env | 300 BCU-hrs pooled | 10 GB pooled | 1 TB, 1M req | $20/mes |
| **Pro Plus** | 100 apps, 10 env | 600 BCU-hrs pooled | 20 GB pooled | 50 TB, 10M req | $45/mes |

#### Overage (si se excede el plan)

| Recurso | Costo |
|---------|-------|
| Memoria | $0.016 / GB-hr |
| CPU | $0.12 / vCPU-hr |
| Backend compute | $0.10 / BCU-hr |
| DB storage | $0.125 / GB-mes |

### Estimado para 1,000 req/s sostenidas (producción real)

A carga alta sostenida, se superaría el free tier. Estimado con Plan Pro + overage:

| Concepto | Costo Mensual Aprox. |
|----------|---------------------|
| Plan Pro (base) | $20 |
| Backend compute adicional | ~$60 |
| DB storage adicional (~5 GB) | ~$0.63 |
| Data transfer adicional | ~$10 |
| **Total estimado** | **~$90/mes** |

Nota: Amplify Gen 3 incluye PostgreSQL serverless en todos los planes. No se necesita RDS separado, lo que reduce significativamente el costo vs. la arquitectura tradicional (~$445 → ~$90).
