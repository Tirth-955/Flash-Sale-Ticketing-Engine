# Benchmark — `pessimistic` Strategy (`SELECT ... FOR UPDATE`)

**Headline:** Two fresh runs in the same session sold **100 of 100** tickets (**0 oversold**, `invariants_hold: true`) with p95 **6.83 ms** and **6.23 ms**.

## Environment & Configuration

| Setting / Spec | Value |
| --- | --- |
| CPU | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz) |
| RAM | 16.0 GB (15.6 GB usable) |
| Strategy | `PURCHASE_STRATEGY=pessimistic` |
| Rate limiter | `RATE_LIMIT_ENABLED=false` |
| `DB_POOL_MAX` | `10` (from `src/db/db.ts`) |
| Event ID | `fe3344d3-7846-40f2-8f41-2d342bffd349` |
| Initial stock | `100` |
| Load profile | `ramping-arrival-rate` (`50 → 100 → 250 → 500 → 0` req/s, max 500 VUs, 50s) |

## Fresh Runs (current session)

| Metric | Run 1 | Run 2 |
| --- | --- | --- |
| Total requests (`http_reqs`) | `9,874` | `9,874` |
| Throughput | `197.47 req/s` | `197.47 req/s` |
| HTTP 201 (`http_201_created`) | `100` | `100` |
| HTTP 409 (`http_409_conflict`) | `9,774` | `9,774` |
| Unexpected 5xx | `0` | `0` |
| avg | `2.92 ms` | `2.98 ms` |
| med | `2.43 ms` | `2.62 ms` |
| p90 | `4.84 ms` | `4.62 ms` |
| **p95** | **`6.83 ms`** | **`6.23 ms`** |
| p99 | `15.22 ms` | `14.42 ms` |
| max | `58.69 ms` | `54.28 ms` |
| Final `available_stock` | `0` | `0` |
| Active sold (`PENDING` + `CONFIRMED`) | `100` | `100` |
| **Oversold tickets** | **`0`** | **`0`** |
