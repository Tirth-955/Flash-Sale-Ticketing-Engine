# Benchmark — `naive` vs `pessimistic` vs `atomic`

**Question:** under a flash sale on one hot event row, which purchase strategy is correct, and what does the broken baseline cost in latency?

**Answer:** `naive` is the fastest (mean p95 **4.47 ms**) and the only one that oversells: **3 / 2 / 3** tickets over stock across three runs. Both correct strategies sold **100 of 100** every run. `pessimistic` (`SELECT ... FOR UPDATE`) and `atomic` (conditional `UPDATE`) are **effectively tied** — mean p95 **8.10 ms vs 7.29 ms**, a `0.81 ms` gap that is smaller than `pessimistic`'s own `2.27 ms` spread.

## Conditions

Same machine and setup for all nine runs (three per strategy):

| Setting          | Value                                                                    |
| ---------------- | ------------------------------------------------------------------------ |
| CPU              | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz)                          |
| RAM              | 16.0 GB (15.6 GB usable)                                                 |
| Event            | `fe3344d3-7846-40f2-8f41-2d342bffd349`, initial stock `100`              |
| Load             | `ramping-arrival-rate` 50 → 100 → 250 → 500 → 0 req/s, max 500 VUs, 50 s |
| Rate limiter     | `RATE_LIMIT_ENABLED=false`                                               |
| DB pool          | `max: 10` (`src/db/db.ts`)                                               |
| Artificial delay | disabled (no `sleep` between read and write in `naive`)                  |

## Results — 3 Runs Per Strategy

Per-run values; the mean column is the arithmetic mean of the three runs.

| Metric                       | `naive`                     | `pessimistic`               | `atomic`                    |
| ---------------------------- | --------------------------- | --------------------------- | --------------------------- |
| Total requests               | `9,874` / `9,874` / `9,874` | `9,874` / `9,874` / `9,875` | `9,874` / `9,874` / `9,874` |
| Throughput                   | `~197.48 req/s` each        | `~197.48 req/s` each        | `~197.48 req/s` each        |
| HTTP 201 per run             | `103 / 102 / 103`           | `100 / 100 / 100`           | `100 / 100 / 100`           |
| HTTP 409 per run             | `9,771 / 9,772 / 9,771`     | `9,774 / 9,774 / 9,775`     | `9,774 / 9,774 / 9,774`     |
| Unexpected 5xx               | `0`                         | `0`                         | `0`                         |
| avg (mean)                   | `2.03 ms`                   | `3.67 ms`                   | `3.89 ms`                   |
| med (mean)                   | `1.75 ms`                   | `2.80 ms`                   | `3.11 ms`                   |
| p90 (mean)                   | `3.48 ms`                   | `5.46 ms`                   | `5.62 ms`                   |
| **p95 (mean)**               | **`4.47 ms`**               | **`8.10 ms`**               | **`7.29 ms`**               |
| p99 (mean)                   | `8.83 ms`                   | `28.71 ms`                  | `28.42 ms`                  |
| **Oversold per run**         | **`3 / 2 / 3`**             | **`0 / 0 / 0`**             | **`0 / 0 / 0`**             |
| `available + active = total` | `false`                     | `true`                      | `true`                      |

Per-run p95: `naive` `4.62 / 4.31 / 4.48`, `pessimistic` `7.46 / 7.28 / 9.55`, `atomic` `7.27 / 7.92 / 6.68`.

## Verdict

- **Correctness:** `pessimistic` and `atomic` sold exactly 100 of 100 in all six runs. `naive` oversold in all three runs (`103 / 102 / 103` sold) — see [`naive.md`](./naive.md).
- **Latency:** `naive` is fastest because it takes no lock and runs no transaction. That is the trade-off this project demonstrates: the fastest path is the wrong one.
- **`pessimistic` vs `atomic`:** mean p95 `8.10` vs `7.29 ms`. The gap is `0.81 ms`, but `pessimistic` alone ranged `7.28–9.55 ms`, so the difference is within noise. **No reliable winner.** Both also land within `0.3 ms` of each other on p99 (`28.71` vs `28.42 ms`).
- **No unexpected 5xx** in any run. A `409` here is a business outcome (sold out), not a failure.

## Why the two correct strategies are close

Both serialize on the same event row:

- **`pessimistic`** takes a row lock first (`FOR UPDATE`), queues writers, then decrements and inserts.
- **`atomic`** does the decrement and insert through one conditional `UPDATE`, so it has fewer round trips, but it still serializes on the same row.

At ~197 req/s average with only 10 pooled connections, p95 is dominated by waiting for a connection or the row lock, not by the choice between the two SQL shapes. A focused constant-arrival-rate run at 500 req/s would be needed to separate them, and even then the difference would likely stay small.

## Which strategy for which situation

- **`atomic` is the default.** It is the simplest correct path: one conditional `UPDATE ... WHERE available_stock >= $qty` plus the reservation insert in the same transaction. Fewest round trips, no explicit lock statement. Use it for the normal booking endpoint.
- **`pessimistic` (`SELECT ... FOR UPDATE`) is the fallback when you must read and branch before writing** — for example checking several rules against the same row, or an admin/ops action. It is equally correct, but it takes an explicit lock, so writers queue on the one hot event row. It measured slightly slower here, but the gap is within its own spread — pick on clarity, not on these numbers.
- **`naive` is never for production.** It is kept only as evidence: fastest, and it oversold in every run. Use it in tests and demos to show the bug, never in a real sale.

## Caveats

- Every run is from **one laptop** (i5-12500H, 16 GB) driven by the same k6 script. The ~`197 req/s` throughput is the load generator's target for all three strategies, not a measurement of system capacity.
- p95 is averaged over the full 50 s ramp, which spends most of its time below 250 req/s.
- These results are a **relative comparison within this setup, not production capacity**.

## Related files

- [`naive.md`](./naive.md) — the buggy baseline (latest run: 103/100, 3 oversold)
- [`pessimistic.md`](./pessimistic.md) — 3 runs, 0 oversold
- [`atomic.md`](./atomic.md) — 3 runs, 0 oversold
- [`../race-condition.md`](../race-condition.md) — the interleaving that causes the naive oversell
