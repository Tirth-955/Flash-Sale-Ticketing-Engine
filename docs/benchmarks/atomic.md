# Benchmark — `atomic` Strategy (conditional `UPDATE`)

**Headline:** Two fresh runs in the same session sold **100 of 100** tickets (**0 oversold**, `invariants_hold: true`) with p95 **6.67 ms** and **6.68 ms**.

## Environment & Configuration

| Setting / Spec | Value |
| --- | --- |
| CPU | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz) |
| RAM | 16.0 GB (15.6 GB usable) |
| Strategy | `PURCHASE_STRATEGY=atomic` |
| Rate limiter | `RATE_LIMIT_ENABLED=false` |
| `DB_POOL_MAX` | `10` (from `src/db/db.ts`) |
| Event ID | `fe3344d3-7846-40f2-8f41-2d342bffd349` |
| Initial stock | `100` |
| Load profile | `ramping-arrival-rate` (`50 → 100 → 250 → 500 → 0` req/s, max 500 VUs, 50s) |

## Fresh Runs (current session)

| Metric | Run 1 | Run 2 |
| --- | --- | --- |
| Total requests (`http_reqs`) | `9,874` | `9,874` |
| Throughput | `197.47 req/s` | `197.48 req/s` |
| HTTP 201 (`http_201_created`) | `100` | `100` |
| HTTP 409 (`http_409_conflict`) | `9,774` | `9,774` |
| Unexpected 5xx | `0` | `0` |
| avg | `3.44 ms` | `3.39 ms` |
| med | `2.96 ms` | `2.93 ms` |
| p90 | `5.10 ms` | `5.13 ms` |
| **p95** | **`6.67 ms`** | **`6.68 ms`** |
| p99 | `17.40 ms` | `16.66 ms` |
| max | `66.11 ms` | `75.96 ms` |
| Final `available_stock` | `0` | `0` |
| Active sold (`PENDING` + `CONFIRMED`) | `100` | `100` |
| **Oversold tickets** | **`0`** | **`0`** |
