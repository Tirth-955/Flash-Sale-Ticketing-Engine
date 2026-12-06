# Benchmark — `atomic` Strategy (conditional `UPDATE`)

**Headline:** Three runs in the same session each sold **100 of 100** tickets (**0 oversold**, `invariants_hold: true`) with p95 **7.27 / 7.92 / 6.68 ms** (mean **7.29 ms**).

## Environment & Configuration

| Setting / Spec | Value                                                                       |
| -------------- | --------------------------------------------------------------------------- |
| CPU            | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz)                             |
| RAM            | 16.0 GB (15.6 GB usable)                                                    |
| Strategy       | `PURCHASE_STRATEGY=atomic`                                                  |
| Rate limiter   | `RATE_LIMIT_ENABLED=false`                                                  |
| `DB_POOL_MAX`  | `10` (from `src/db/db.ts`)                                                  |
| Event ID       | `fe3344d3-7846-40f2-8f41-2d342bffd349`                                      |
| Initial stock  | `100`                                                                       |
| Load profile   | `ramping-arrival-rate` (`50 → 100 → 250 → 500 → 0` req/s, max 500 VUs, 50s) |

## Load Test Results — 3 Runs

| Metric                         | Run 1          | Run 2          | Run 3          | Mean           |
| ------------------------------ | -------------- | -------------- | -------------- | -------------- |
| Total requests (`http_reqs`)   | `9,874`        | `9,874`        | `9,874`        | `9,874`        |
| Throughput                     | `197.48 req/s` | `197.47 req/s` | `197.48 req/s` | `197.48 req/s` |
| HTTP 201 (`http_201_created`)  | `100`          | `100`          | `100`          | `100`          |
| HTTP 409 (`http_409_conflict`) | `9,774`        | `9,774`        | `9,774`        | `9,774`        |
| Unexpected 5xx                 | `0`            | `0`            | `0`            | `0`            |
| avg                            | `3.92 ms`      | `4.29 ms`      | `3.46 ms`      | `3.89 ms`      |
| min                            | `0.31 ms`      | `0.32 ms`      | `0.30 ms`      | —              |
| med                            | `3.20 ms`      | `3.22 ms`      | `2.92 ms`      | `3.11 ms`      |
| p90                            | `5.60 ms`      | `5.89 ms`      | `5.38 ms`      | `5.62 ms`      |
| **p95**                        | **`7.27 ms`**  | **`7.92 ms`**  | **`6.68 ms`**  | **`7.29 ms`**  |
| p99                            | `28.31 ms`     | `39.06 ms`     | `17.90 ms`     | `28.42 ms`     |
| max                            | `77.82 ms`     | `75.00 ms`     | `105.41 ms`    | —              |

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

- The conditional `UPDATE ... WHERE available_stock >= $qty RETURNING ...` and the reservation insert run in one transaction. PostgreSQL serializes writers on the event row, so the 9,774 losing requests get a clean `409` instead of overselling.
- The p95 spread across runs (`6.68–7.92 ms`) is normal single-laptop variance. Run 3 had the best p95 but the worst single request (`105.41 ms`).
- Comparison against `pessimistic` and `naive` is in [`comparison.md`](./comparison.md).

## Caveats

- Numbers are from one laptop and are a **relative comparison**, not production capacity.
- p95 is averaged over the full 50 s ramp, which spends most of its time below 250 req/s.
