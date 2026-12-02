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

## Raw k6 Summary

```text
PS E:\Engg\Projects\Flash-Sale-Ticketing-Engine> k6 run -e BASE_URL=http://localhost:3000 -e EVENT_ID=fe3344d3-7846-40f2-8f41-2d342bffd349 -e STRATEGY=naive k6/reserve.js

         /\      Grafana   /‾‾/  
    /\  /  \     |\  __   /  /   
   /  \/    \    | |/ /  /   ‾‾\ 
  /          \   |   (  |  (‾)  |
 / __________ \  |_|\_\  \_____/ 


     execution: local
        script: k6/reserve.js
        output: -

     scenarios: (100.00%) 1 scenario, 500 max VUs, 1m20s max duration (incl. graceful stop):
              * flash_sale: Up to 500.00 iterations/s for 50s over 5 stages (maxVUs: 100-500, gracefulStop: 30s)



  █ THRESHOLDS 

    http_req_duration
    ✗ 'p(95)<500' p(95)=675.87ms

    http_req_failed
    ✓ 'rate<0.05' rate=0.00%


  █ TOTAL RESULTS 

    checks_total.......: 9723    194.456026/s
    checks_succeeded...: 100.00% 9723 out of 9723
    checks_failed......: 0.00%   0 out of 9723

    ✓ status is 201 or 409

    CUSTOM
    http_201_created...............: 102    2.039958/s
    http_409_conflict..............: 9621   192.416067/s

    HTTP
    http_req_duration..............: avg=63.8ms  min=503µs med=1.96ms max=906.53ms p(90)=127.72ms p(95)=675.87ms
      { expected_response:true }...: avg=63.8ms  min=503µs med=1.96ms max=906.53ms p(90)=127.72ms p(95)=675.87ms
    http_req_failed................: 0.00%  0 out of 9723
    http_reqs......................: 9723   194.456026/s

    EXECUTION
    dropped_iterations.............: 151    3.019938/s
    iteration_duration.............: avg=63.95ms min=503µs med=2.1ms  max=906.53ms p(90)=127.98ms p(95)=676.37ms
    iterations.....................: 9723   194.456026/s
    vus............................: 0      min=0         max=223
    vus_max........................: 246    min=100       max=246

    NETWORK
    data_received..................: 3.8 MB 77 kB/s
    data_sent......................: 5.1 MB 102 kB/s




running (0m50.0s), 000/246 VUs, 9723 complete and 0 interrupted iterations
flash_sale ✓ [======================================] 000/246 VUs  50s  007.07 iters/s
ERRO[0051] thresholds on metrics 'http_req_duration' have been crossed
```

## Invariant Verification Output

```text
PS E:\Engg\Projects\Flash-Sale-Ticketing-Engine> npx tsx scripts/verify-invariants.ts fe3344d3-7846-40f2-8f41-2d342bffd349
Event: FlashSale Launch Concert (fe3344d3-7846-40f2-8f41-2d342bffd349)
total_stock:        100
available_stock:    0
active_sold:        102 (102 reservations)
oversold:           2
available + active: 102 === 100 -> false
invariants_hold:    false
```
