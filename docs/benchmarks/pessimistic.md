# Benchmark — `pessimistic` Strategy (`SELECT ... FOR UPDATE`)

**Headline:** Sold **100 of 100** tickets (**0 oversold**, `invariants_hold: true`), `9.32 ms` p95 latency.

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

## Summary Metrics

| Metric | Value |
| --- | --- |
| Total requests (`http_reqs`) | `9,874` |
| Throughput | `197.48 req/s` |
| HTTP 201 (`http_201_created`) | `100` |
| HTTP 409 (`http_409_conflict`) | `9,774` |
| Unexpected 5xx | `0` |
| p95 latency (`http_req_duration`) | `9.32 ms` |
| Final `available_stock` | `0` |
| Active sold (`PENDING` + `CONFIRMED`) | `100` |
| **Oversold tickets** | **`0`** |
