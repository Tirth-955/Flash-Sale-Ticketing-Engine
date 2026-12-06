# Why the Naive Strategy Oversold (Race Condition Analysis)

Under load testing against an event with **100 tickets** (`PURCHASE_STRATEGY=naive`, `RATE_LIMIT_ENABLED=false`), the naive implementation sold **103 tickets** (**3 oversold**).

Full run details are recorded in [naive.md](./benchmarks/naive.md).

## Measured Numbers

| Metric                                | Value                    |
| ------------------------------------- | ------------------------ |
| Total requests                        | `9,874` (`197.48 req/s`) |
| HTTP 201 (reservations created)       | `103`                    |
| HTTP 409 (sold out)                   | `9,771`                  |
| HTTP 5xx                              | `0`                      |
| p95 latency                           | `4.48 ms`                |
| Initial `total_stock`                 | `100`                    |
| Final `available_stock`               | `0`                      |
| Active sold (`PENDING` + `CONFIRMED`) | `103`                    |
| **Oversold tickets**                  | **`3`**                  |

## Why Single-Threaded Node.js Still Races

Node.js runs JavaScript on a single event loop, **not** each HTTP request atomically from start to finish. Every `await` (reading the event from PostgreSQL, updating `available_stock`, inserting into `reservations`) yields control back to the event loop while waiting on database I/O. Multiple concurrent requests — and multiple API server instances — interleave their queries at the database level.

## The Interleaving

Suppose 1 ticket remains (`available_stock = 1`), and two requests (`T1` and `T2`) arrive at nearly the same time:

```text
T1: read stock = 1
T2: read stock = 1
T1: stock >= 1 → write stock = 0, insert reservation
T2: stock >= 1 → write stock = 0, insert reservation   ← two tickets sold, one existed
```

At the SQL level, the two requests execute like this:

```text
Time  Request T1                                      Request T2
────  ──────────────────────────────────────────────  ──────────────────────────────────────────────
  1   SELECT available_stock FROM events WHERE id=$1
      → returns 1
  2                                                   SELECT available_stock FROM events WHERE id=$1
                                                      → returns 1 (stale read; T1 hasn't written yet)
  3   Check in JS: 1 >= 1 (passes)
      Compute in JS: nextStock = 1 - 1 = 0
  4                                                   Check in JS: 1 >= 1 (passes)
                                                      Compute in JS: nextStock = 1 - 1 = 0
  5   UPDATE events SET available_stock = 0
      INSERT INTO reservations (...) → 201 Created
  6                                                   UPDATE events SET available_stock = 0
                                                      INSERT INTO reservations (...) → 201 Created
```

## What Went Wrong

1. **Check-then-act race condition:** Both `T1` and `T2` read `available_stock = 1` before either wrote back to PostgreSQL. By the time `T2` executes its `UPDATE` and `INSERT`, the condition it checked (`available_stock >= 1`) is no longer true, yet `T2` still proceeds to create a reservation.
2. **Lost update:** Both `T1` and `T2` compute `nextStock = readStock - quantity` (`1 - 1 = 0`) in application memory and send an **absolute write** (`SET available_stock = 0`). `T2` overwrites `T1`'s update with `0` instead of decrementing from `0` to `-1`. Because `0 >= 0`, the database `CHECK (available_stock >= 0)` constraint never catches it, leaving `available_stock = 0` while two `PENDING` reservations exist for one ticket.

## How We Fix It

Both steps — checking/decrementing `available_stock` and inserting the reservation — must happen inside a single PostgreSQL transaction without relying on a stale application-level read:

- **Pessimistic lock (`SELECT ... FOR UPDATE`):** Lock the event row first so `T2` blocks until `T1` commits, then `T2` reads `available_stock = 0` and returns `409`.
- **Atomic conditional update (`UPDATE ... WHERE available_stock >= $qty RETURNING ...`):** Let PostgreSQL serialize the row update and reject `T2` when zero rows are updated.

Both fixes are measured in [comparison.md](./benchmarks/comparison.md): each sold exactly **100 of 100** with **0 oversold**.
