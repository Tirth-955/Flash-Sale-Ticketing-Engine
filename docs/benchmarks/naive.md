# Benchmark — `naive` Strategy

**Headline:** Sold **102 of 100** tickets (**2 oversold**, `invariants_hold: false`).

Reproduced naturally under load without adding an artificial delay between the read and write in `NaiveStrategy`.

## Environment & Configuration

| Setting / Spec | Value |
| --- | --- |
| CPU | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz) |
| RAM | 16.0 GB (15.6 GB usable) |
| Strategy | `PURCHASE_STRATEGY=naive` |
| Rate limiter | `RATE_LIMIT_ENABLED=false` |
| `DB_POOL_MAX` | `10` (from `src/db/db.ts`) |
| Event ID | `fe3344d3-7846-40f2-8f41-2d342bffd349` |
| Initial stock | `100` |
| Load profile | `ramping-arrival-rate` (`50 → 100 → 250 → 500 → 0` req/s, max 500 VUs, 50s) |

## Summary Metrics

| Metric | Value |
| --- | --- |
| Total requests (`http_reqs`) | `9,723` |
| Throughput | `194.46 req/s` |
| HTTP 201 (`http_201_created`) | `102` |
| HTTP 409 (`http_409_conflict`) | `9,621` |
| Unexpected 5xx | `0` |
| p95 latency (`http_req_duration`) | `675.87 ms` |
| Final `available_stock` | `0` |
| Active sold (`PENDING` + `CONFIRMED`) | `102` |
| **Oversold tickets** | **`2`** |
