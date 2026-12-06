# Benchmark — `pessimistic` vs `atomic` (p95 under high contention)

**Question:** which correct strategy has better p95 when many users hit the same event row?

**Answer:** they are effectively tied. Across two fresh runs each, `SELECT ... FOR UPDATE` averaged **6.53 ms** p95 vs atomic's **6.68 ms** — a **0.15 ms (~2%)** difference, which is smaller than `FOR UPDATE`'s own run-to-run spread (**0.60 ms**). This data does **not** show a reliable winner.

## Conditions

Same machine and setup for all four runs:

| Setting | Value |
| --- | --- |
| CPU | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz) |
| RAM | 16.0 GB (15.6 GB usable) |
| Event | `fe3344d3-7846-40f2-8f41-2d342bffd349`, initial stock `100` |
| Load | `ramping-arrival-rate` 50 → 100 → 250 → 500 → 0 req/s, max 500 VUs, 50 s |
| Rate limiter | `RATE_LIMIT_ENABLED=false` |
| DB pool | `max: 10` (`src/db/db.ts`) |
| Artificial delay | disabled (`sleep` commented out in both strategies) |

## Results (two fresh runs per strategy)

| Metric | `pessimistic` #1 | `pessimistic` #2 | `atomic` #1 | `atomic` #2 |
| --- | --- | --- | --- | --- |
| Total requests | 9,874 | 9,874 | 9,874 | 9,874 |
| Throughput | 197.47 req/s | 197.47 req/s | 197.47 req/s | 197.48 req/s |
| HTTP 201 | 100 | 100 | 100 | 100 |
| HTTP 409 | 9,774 | 9,774 | 9,774 | 9,774 |
| Unexpected 5xx | 0 | 0 | 0 | 0 |
| avg | 2.92 ms | 2.98 ms | 3.44 ms | 3.39 ms |
| med | 2.43 ms | 2.62 ms | 2.96 ms | 2.93 ms |
| p90 | 4.84 ms | 4.62 ms | 5.10 ms | 5.13 ms |
| **p95** | **6.83 ms** | **6.23 ms** | **6.67 ms** | **6.68 ms** |
| p99 | 15.22 ms | 14.42 ms | 17.40 ms | 16.66 ms |
| max | 58.69 ms | 54.28 ms | 66.11 ms | 75.96 ms |
| Oversold | 0 | 0 | 0 | 0 |

**Means:** p95 `6.53` vs `6.68` ms; avg `2.95` vs `3.42` ms; p99 `14.82` vs `17.03` ms.

## Verdict

- **p95:** 6.53 ms (`FOR UPDATE`) vs 6.68 ms (atomic) → **0.15 ms apart**.
- That gap is **smaller than `FOR UPDATE`'s own spread** (6.83 − 6.23 = 0.60 ms), so it is noise. **No reliable winner.**
- `FOR UPDATE` is marginally better on avg and p99, but those gaps (0.47 ms and 2.21 ms) are also small relative to singl
e-laptop variance.
- Both strategies sold exactly 100/100 tickets with 0 oversold and 0 unexpected 5xx.

## Why they are close

Both strategies serialize on the same event row:

- **`FOR UPDATE`** takes a row lock first, queues writers, then decrements and inserts.
- **Atomic** does the decrement + insert in a single conditional statement, so it does fewer round trips, but it still se
rializes on the same row.

At ~197 req/s average with only 10 pooled connections, p95 is dominated by waiting for a connection / the row lock, not b
y the choice between the two SQL shapes.

## Caveats

- Numbers are from one laptop and are a **relative comparison**, not production capacity.
- p95 here is averaged over the full 50 s ramp, which spends most of its time below 250 req/s. To isolate the 500 req/s s
tage, a focused constant-arrival-rate run would be the next step.
- Earlier runs in this repo (`atomic` 22.72 ms, `pessimistic` 9.32 ms) were taken in a different session and are kept in 
their per-strategy files as historical data; they are **not** part of this head-to-head.

## Related files

- `docs/benchmarks/atomic.md`
- `docs/benchmarks/pessimistic.md`
- `docs/benchmarks/naive.md` (the buggy baseline: 102/100 sold)