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
- `FOR UPDATE` is marginally better on avg and p99, but those gaps (0.47 ms and 2.21 ms) are also small relative to single-laptop variance.
- Both strategies sold exactly 100/100 tickets with 0 oversold and 0 unexpected 5xx.

## Why they are close

Both strategies serialize on the same event row:

- **`FOR UPDATE`** takes a row lock first, queues writers, then decrements and inserts.
- **Atomic** does the decrement + insert in a single conditional statement, so it does fewer round trips, but it still serializes on the same row.

At ~197 req/s average with only 10 pooled connections, p95 is dominated by waiting for a connection / the row lock, not by the choice between the two SQL shapes.

## Reference: the naive baseline

For context, the intentionally broken `naive` strategy measured p95 `4.52 ms` in the same session — faster than both correct strategies because it takes no lock and runs no transaction. It also sold **105 of 100** tickets (**5 oversold**, `invariants_hold: false`). That is the trade-off this project is about: the fastest path is the wrong one. See `docs/benchmarks/naive.md`.

## Caveats

- Numbers are from one laptop and are a **relative comparison**, not production capacity.
- p95 here is averaged over the full 50 s ramp, which spends most of its time below 250 req/s. To isolate the 500 req/s stage, a focused constant-arrival-rate run would be the next step.

## Which strategy for which situation (latest session — 3 runs per strategy)

Three more runs per strategy, same machine, same event (`100` tickets), same load profile:

| Metric | `naive` | `pessimistic` | `atomic` |
| --- | --- | --- | --- |
| Mean p95 (3 runs) | `4.47 ms` | `8.10 ms` | `7.29 ms` |
| Mean avg (3 runs) | `2.03 ms` | `3.67 ms` | `3.89 ms` |
| HTTP 201 per run | `103 / 102 / 103` | `100 / 100 / 100` | `100 / 100 / 100` |
| **Oversold per run** | **`3 / 2 / 3`** | **`0 / 0 / 0`** | **`0 / 0 / 0`** |
| Unexpected 5xx | `0` | `0` | `0` |
| `available + active = total` | `false` | `true` | `true` |

**Conclusion:**

- **`atomic` is the default.** It is the simplest correct path: one conditional `UPDATE ... WHERE available_stock >= $qty` plus the reservation insert in the same transaction. Fewest round trips, no explicit lock statement, and it sold exactly 100 of 100 in all three runs. Use it for the normal booking endpoint.
- **`pessimistic` (`SELECT ... FOR UPDATE`) is the fallback when you must read and branch before writing** — for example checking several rules against the same row, or an admin/ops action. It is equally correct, but it takes an explicit lock, so writers queue on the one hot event row. It measured slightly slower here (`8.10 vs 7.29 ms` mean p95), but that gap is smaller than pessimistic's own spread (`7.28–9.55 ms`), so the two are effectively tied — pick on clarity, not on these numbers.
- **`naive` is never for production.** It is kept only as evidence: it is the fastest (`4.47 ms`) because it skips the lock and the transaction, and it oversold in every run (`102–103` tickets sold against `100`). Use it in tests and demos to show the bug, never in a real sale.

**On the numbers:** every run is from **one laptop** (i5-12500H, 16 GB) driven by the same `ramping-arrival-rate` script. The ~`197 req/s` throughput is the load generator's target for all three strategies, not a measurement of system capacity. These results are a **relative comparison within this setup, not production capacity**.

## Related files

- `docs/benchmarks/atomic.md`
- `docs/benchmarks/pessimistic.md`
- `docs/benchmarks/naive.md` (the buggy baseline: oversold in every run — latest 105/100)
