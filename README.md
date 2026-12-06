# FlashSale — Flash Sale Ticketing Engine

A backend-focused ticketing service for flash sales, where thousands of users try to buy the same 100 tickets at once. Built with Node.js, TypeScript, Express 5, PostgreSQL, Redis and Drizzle ORM. The project is deliberately built in two steps: first a **naive** purchase path that oversells under load, then two correct strategies (**pessimistic locking** and an **atomic conditional update**), with k6 benchmarks proving the difference. PostgreSQL owns ticket inventory; Redis is only used for health checks today and is reserved for rate limiting. Every request is validated with Zod, every query is typed through Drizzle, and the hot-path SQL is written out explicitly so the concurrency behaviour is visible in review.

---

## Proven with k6

Same event (100 tickets), same machine, same load profile (`ramping-arrival-rate` 50 → 100 → 250 → 500 req/s, max 500 VUs, 50 s), rate limiter off. Three runs per strategy.

| Strategy | HTTP 201 (per run) | **Oversold** | Mean p95 | Mean p99 | Unexpected 5xx |
| --- | --- | --- | --- | --- | --- |
| `naive` (broken) | `103 / 102 / 103` | **`3 / 2 / 3`** | `4.47 ms` | `8.83 ms` | `0` |
| `pessimistic` (`FOR UPDATE`) | `100 / 100 / 100` | **`0 / 0 / 0`** | `8.10 ms` | `28.71 ms` | `0` |
| `atomic` (default) | `100 / 100 / 100` | **`0 / 0 / 0`** | `7.29 ms` | `28.42 ms` | `0` |

The naive path is the fastest because it takes no lock and runs no transaction — and that is exactly why it is wrong. The two correct strategies are effectively tied: the `0.81 ms` p95 gap is smaller than `pessimistic`'s own `2.27 ms` run-to-run spread.

These numbers are from **one laptop** and are a **relative comparison**, not production capacity. Full runs, invariants and raw per-run tables: [`docs/benchmarks/`](docs/benchmarks/).

---

## Architecture

```mermaid
flowchart TD
    A["Client<br/>(curl / Bruno / k6)"] --> B["Express 5 API<br/>Node.js + TypeScript"]

    B --> C["Routes"]
    C --> D["Controllers"]
    D --> E["Services"]
    E --> F["Repositories / Purchase strategies"]

    F --> G[("PostgreSQL 19<br/>source of truth<br/>users · events · reservations · orders")]
    B --> H[("Redis 8<br/>health check today<br/>rate limiting later")]

    B -.-> I["Expiry worker<br/>(planned, P1)"]
    I -.-> G
```

```text
Client (curl / Bruno / k6)
        │
        ▼
Express 5 + TypeScript
  routes → controllers → services → repositories / strategies
        │                         │
        │                         └──► PostgreSQL   (inventory, reservations, orders)
        │
        └──► Redis (health status; rate limiting is a later step)
```

Rules the code follows:

- **No SQL in routes or controllers.**
- Repositories accept an executor (`tx ?? db`), so every query inside a transaction uses the transaction connection.
- One error shape for the whole API.

---

## Reservation lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: reserve (stock decremented)
    PENDING --> CONFIRMED: pay succeeds
    PENDING --> CANCELLED: user cancels (stock restored)
    PENDING --> EXPIRED: TTL passes (stock restored)
    CONFIRMED --> [*]
    CANCELLED --> [*]
    EXPIRED --> [*]
```

Today the API only creates `PENDING` reservations. Pay, cancel and the expiry worker are the next milestone (see [Known limitations](#known-limitations)).

---

## How overselling is prevented

### 1. Naive (kept only as evidence — do **not** use)

The app reads the stock, decides in application memory, then writes an **absolute** value:

```sql
SELECT available_stock FROM events WHERE id = $1;   -- both requests read 1
-- app: nextStock = 1 - 1 = 0
UPDATE events SET available_stock = 0 WHERE id = $1; -- lost update
INSERT INTO reservations (...) VALUES (...);         -- both requests insert
```

Two requests read `1` before either writes, both pass the check, both write `0`, and both create a reservation. That is a **check-then-act race condition** and a **lost update**. The `CHECK (available_stock >= 0)` constraint never fires because `0` is a valid value. The interleaving is written out in [`docs/race-condition.md`](docs/race-condition.md).

### 2. Pessimistic (`PURCHASE_STRATEGY=pessimistic`)

Lock the event row first, then check and write inside one transaction:

```sql
BEGIN;

SELECT available_stock, status, sale_start, sale_end
FROM events
WHERE id = $1
FOR UPDATE;                                    -- second writer blocks here

-- app validates status + sale window + stock
UPDATE events
SET available_stock = available_stock - $2
WHERE id = $1;

INSERT INTO reservations (user_id, event_id, quantity, status, expires_at, idempotency_key)
VALUES ($3, $1, $2, 'PENDING', $4, $5);

COMMIT;
```

The second request waits for the row lock, re-reads the committed value (`0`), and returns `409 SOLD_OUT`.

### 3. Atomic (`PURCHASE_STRATEGY=atomic`, the default)

The stock decrement and reservation insert are a **single statement** (a data-modifying CTE):

```sql
WITH dec AS (
    UPDATE events
    SET available_stock = available_stock - $1
    WHERE id = $2
      AND status = 'PUBLISHED'
      AND now() BETWEEN sale_start AND sale_end
      AND available_stock >= $1
    RETURNING id
)
INSERT INTO reservations (user_id, event_id, quantity, status, expires_at, idempotency_key)
SELECT $3, dec.id, $1, 'PENDING', $4, $5
FROM dec
RETURNING *;
```

If the `UPDATE` matches no row, the `INSERT ... SELECT` inserts nothing, and the API reads the event once to decide between `404` (not found / unpublished), `409 SALE_NOT_OPEN`, or `409 SOLD_OUT`.

> Both correct strategies serialize on the same event row. The difference is shape, not correctness.

---

## Why PostgreSQL owns inventory

- **Durability and transactions.** A reservation and its stock decrement must commit or roll back together. PostgreSQL gives that for free.
- **One source of truth.** There is no second counter to reconcile, no compensation logic, and no "Redis decremented but the insert failed" window.
- **Row-level locking.** `UPDATE` / `FOR UPDATE` serialize writers correctly across multiple API instances. An in-memory lock would not.
- **Defense in depth.** `CHECK (available_stock >= 0)` turns a logic bug into a loud constraint violation instead of silent overselling.
- **Redis stays out of the sale decision.** Today it is only a health dependency; later it will hold rate-limit counters, never ticket stock.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime / language | Node.js 22+ · TypeScript (strict) |
| Framework | Express 5 |
| Database | PostgreSQL 19 (Docker) |
| Cache / health | Redis 8 (Docker) |
| DB access | Drizzle ORM + `sql` templates for hot queries |
| Migrations | Drizzle Kit |
| Validation | Zod |
| Auth | JWT + bcrypt |
| Logging | Pino (structured JSON, request id) |
| Load testing | k6 |
| Infra | Docker Compose (Postgres + Redis) |

---

## Setup

**Prerequisites:** Node.js 22+, Docker, k6 (only for load tests).

```bash
git clone <repo-url>
cd Flash-Sale-Ticketing-Engine

npm install

# 1. Environment
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
#    Set DATABASE_URL, REDIS_URL, JWT_SECRET (32+ chars)

# 2. Infrastructure
docker compose up -d

# 3. Schema + seed data
npm run db:migrate
npm run db:seed

# 4. Run the API
npm run dev
```

Check it is up:

```bash
curl http://localhost:3000/health
# {"status":"ok","database":"up","redis":"up"}
```

Seeded accounts (password `Password123!`):

| Email | Role |
| --- | --- |
| `admin@flashsale.dev` | `ADMIN` |
| `alice@flashsale.dev` | `USER` |
| `bob@flashsale.dev` | `USER` |

The seed also creates **FlashSale Launch Concert** with 100 tickets, already published and on sale.

### Load test

```bash
# Creates 500 users and k6/tokens.json (git-ignored)
npx tsx scripts/seed-load-users.ts

# Set PURCHASE_STRATEGY in .env, restart the API, then:
k6 run -e BASE_URL=http://localhost:3000 \
       -e EVENT_ID=<event-id> \
       -e STRATEGY=atomic \
       k6/reserve.js

# Check oversell + stock invariant
npx tsx scripts/verify-invariants.ts <event-id>
```

Set `RATE_LIMIT_ENABLED=false` during benchmarks. Reset the event and reservations between strategies before comparing.

---

## Environment variables

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` · `test` · `production` |
| `PORT` | `3000` | HTTP port |
| `LOG_LEVEL` | `info` | `fatal` · `error` · `warn` · `info` · `debug` · `trace` |
| `DATABASE_URL` | — | Required. `postgresql://user:pass@host:5432/db` |
| `REDIS_URL` | — | Required. `redis://localhost:6379` |
| `JWT_SECRET` | — | Required, minimum 32 characters |
| `JWT_EXPIRES_IN` | `1h` | Any `jsonwebtoken` duration |
| `RESERVATION_TTL_SECONDS` | `300` | How long a reservation stays `PENDING` |
| `MAX_TICKETS_PER_RESERVATION` | `5` | Maximum `quantity` per booking (1–10) |
| `PURCHASE_STRATEGY` | `atomic` | `naive` · `pessimistic` · `atomic` (`optimistic` is declared but not implemented) |
| `RATE_LIMIT_ENABLED` | `true` | Config flag only; the limiter middleware is not built yet |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `flashsaleDB` / `flashsale` / `fstepass` | Used by the Compose Postgres container; keep `DATABASE_URL` in sync |

The API refuses to start if a required value is missing or malformed (Zod-validated at boot). Database pool size is currently hard-coded to `10` in `src/db/db.ts`.

---

## API

Base URL: `http://localhost:3000`

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | public | DB + Redis status (`200` healthy, `503` degraded) |
| `POST` | `/auth/register` | public | Create a `USER` account. `201`; duplicate email → `409` |
| `POST` | `/auth/login` | public | Returns `{ token, user }` |
| `GET` | `/events` | public | Published events, paginated (`?page=1&limit=20`) |
| `GET` | `/events/:id` | public | Published event (not found → `404`) |
| `GET` | `/events/:id/availability` | public | Stock + `saleState` (`OPEN`, `UPCOMING`, `ENDED`, `SOLD_OUT`, `UNAVAILABLE`) |
| `POST` | `/events/:id/reservations` | `USER` | Reserve tickets. Requires `Idempotency-Key` header. `201` |
| `POST` | `/admin/events` | `ADMIN` | Create an event. `201` |
| `PATCH` | `/admin/events/:id/publish` | `ADMIN` | Publish a draft event. `200` |

Example booking request:

```bash
curl -X POST http://localhost:3000/events/<event-id>/reservations \
  -H "Authorization: Bearer <jwt>" \
  -H "Idempotency-Key: 4f8c2b1e-..." \
  -H "Content-Type: application/json" \
  -d '{"quantity": 1}'
```

Errors use one envelope:

```json
{
  "error": {
    "code": "SOLD_OUT",
    "message": "Not enough tickets available",
    "requestId": "0f1c..."
  }
}
```

`UNIQUE (user_id, idempotency_key)` protects against duplicate bookings: a repeated key currently returns `409 DUPLICATE_IDEMPOTENCY_KEY` rather than replaying the original reservation.

---

## Database

Four tables: `users`, `events`, `reservations`, `orders`.

Key constraints and indexes:

- `UNIQUE (users.email)`
- `CHECK (events.available_stock >= 0)` and `CHECK (events.available_stock <= events.total_stock)`
- `CHECK (reservations.quantity > 0)`
- `UNIQUE (reservations.user_id, reservations.idempotency_key)`
- `UNIQUE (orders.reservation_id)`
- `reservations (user_id, created_at DESC)`, `reservations (status, expires_at)`, `reservations (event_id)`
- `events (status, sale_start)`

Migrations live in `src/db/migrations/` and are generated with `npm run db:generate`.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the API with `tsx watch` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start` | Run the compiled build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Generate a Drizzle migration |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Seed admin, two users, one published event |
| `npx tsx scripts/seed-load-users.ts` | Create 500 load-test users + `k6/tokens.json` |
| `npx tsx scripts/verify-invariants.ts <eventId> [--strict]` | Print sold / available / oversold and check the stock equation |

---

## Project structure

```text
src/
├── config/          env (Zod), logger
├── db/              drizzle client, redis client, schema/, migrations/, seed
├── middlewares/     request-id, auth, role, validate, error-handler
├── modules/
│   ├── auth/
│   ├── events/
│   ├── health/
│   └── reservations/
│       └── strategies/   naive · pessimistic · atomic + factory
├── utils/           errors, pagination
├── app.ts           Express app + route mounting
└── server.ts        listen + graceful shutdown
scripts/             seed-load-users, verify-invariants
k6/                  reserve.js (ramping-arrival-rate)
docs/                race-condition.md, benchmarks/
```

---

## Known limitations

- **No payment flow yet.** `orders` exists in the schema, but there are no `pay` / `cancel` / `GET /reservations` endpoints.
- **No expiry worker.** `PENDING` reservations are not released automatically; `RESERVATION_TTL_SECONDS` is set but nothing sweeps it.
- **No idempotency replay.** A duplicate `Idempotency-Key` returns `409`; it does not return the previously created reservation.
- **No rate limiter.** `RATE_LIMIT_ENABLED` is a config flag only; Redis is used for the health check.
- **No automated tests or CI yet.** The correctness evidence is the k6 run plus `verify-invariants.ts`.
- **`naive` is not blocked in production.** Set `PURCHASE_STRATEGY=atomic` (the default) in any real environment.
- **`optimistic` is declared but not implemented** — the factory throws if selected.
- **Benchmarks are single-machine.** They compare strategies relatively; they are not production capacity.
- **Pool size is hard-coded** to 10 connections.

Planned next: idempotency replay, expiry worker (`SKIP LOCKED`), mock payment → orders, Redis rate limiting, integration tests, and GitHub Actions CI.

---

## Further reading

- [`docs/race-condition.md`](docs/race-condition.md) — the interleaving that causes the naive oversell
- [`docs/benchmarks/comparison.md`](docs/benchmarks/comparison.md) — three strategies, three runs each, with caveats
- [`docs/benchmarks/naive.md`](docs/benchmarks/naive.md) · [`pessimistic.md`](docs/benchmarks/pessimistic.md) · [`atomic.md`](docs/benchmarks/atomic.md) — per-strategy detail
