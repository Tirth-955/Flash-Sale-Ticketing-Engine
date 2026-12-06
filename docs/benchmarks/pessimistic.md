# Benchmark — `pessimistic` Strategy (`SELECT ... FOR UPDATE`)

**Headline:** Three runs in the same session each sold **100 of 100** tickets (**0 oversold**, `invariants_hold: true`) with p95 **7.46 / 7.28 / 9.55 ms** (mean **8.10 ms**).

## Environment & Configuration

| Setting / Spec | Value                                                                       |
| -------------- | --------------------------------------------------------------------------- |
| CPU            | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz)                             |
| RAM            | 16.0 GB (15.6 GB usable)                                                    |
| Strategy       | `PURCHASE_STRATEGY=pessimistic`                                             |
| Rate limiter   | `RATE_LIMIT_ENABLED=false`                                                  |
| `DB_POOL_MAX`  | `10` (from `src/db/db.ts`)                                                  |
| Event ID       | `fe3344d3-7846-40f2-8f41-2d342bffd349`                                      |
| Initial stock  | `100`                                                                       |
| Load profile   | `ramping-arrival-rate` (`50 → 100 → 250 → 500 → 0` req/s, max 500 VUs, 50s) |

## Load Test Results — 3 Runs

| Metric                         | Run 1          | Run 2          | Run 3          | Mean           |
| ------------------------------ | -------------- | -------------- | -------------- | -------------- |
| Total requests (`http_reqs`)   | `9,874`        | `9,874`        | `9,875`        | `9,874`        |
| Throughput                     | `197.48 req/s` | `197.48 req/s` | `197.48 req/s` | `197.48 req/s` |
| HTTP 201 (`http_201_created`)  | `100`          | `100`          | `100`          | `100`          |
| HTTP 409 (`http_409_conflict`) | `9,774`        | `9,774`        | `9,775`        | `9,774`        |
| Unexpected 5xx                 | `0`            | `0`            | `0`            | `0`            |
| avg                            | `3.45 ms`      | `3.57 ms`      | `3.98 ms`      | `3.67 ms`      |
| min                            | `0.30 ms`      | `0.34 ms`      | `0.30 ms`      | —              |
| med                            | `2.73 ms`      | `2.77 ms`      | `2.89 ms`      | `2.80 ms`      |
| p90                            | `5.22 ms`      | `5.08 ms`      | `6.09 ms`      | `5.46 ms`      |
| **p95**                        | **`7.46 ms`**  | **`7.28 ms`**  | **`9.55 ms`**  | **`8.10 ms`**  |
| p99                            | `23.42 ms`     | `29.27 ms`     | `33.43 ms`     | `28.71 ms`     |
| max                            | `73.55 ms`     | `65.97 ms`     | `65.36 ms`     | —              |

## Invariant Verification — All Runs

| Check                                 | Run 1   | Run 2   | Run 3   |
| ------------------------------------- | ------- | ------- | ------- |
| `total_stock`                         | `100`   | `100`   | `100`   |
| `available_stock`                     | `0`     | `0`     | `0`     |
| Active sold (`PENDING` + `CONFIRMED`) | `100`   | `100`   | `100`   |
| `available_stock + active sold`       | `100`   | `100`   | `100`   |
| Equals `total_stock`?                 | `true`  | `true`  | `true`  |
| **Oversold tickets**                  | **`0`** | **`0`** | **`0`** |

## Notes

- The row is locked with `SELECT ... FOR UPDATE` before the stock check, then the decrement and reservation insert happen in the same transaction. A second request waits on that lock and re-reads the committed value, so it sees `available_stock = 0` and gets `409`.
- The p95 spread across runs (`7.28–9.55 ms`) is larger than `atomic`'s (`6.68–7.92 ms`). This is lock-queue variance: request latency now includes time spent waiting for the row lock.
- Comparison against `atomic` and `naive` is in [`comparison.md`](./comparison.md).

## Caveats

- Numbers are from one laptop and are a **relative comparison**, not production capacity.
- p95 is averaged over the full 50 s ramp, which spends most of its time below 250 req/s.
