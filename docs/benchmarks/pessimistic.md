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

## Raw k6 Summary

```text
PS E:\Engg\Projects\Flash-Sale-Ticketing-Engine> k6 run -e BASE_URL=http://localhost:3000 -e EVENT_ID=fe3344d3-7846-40f2-8f41-2d342bffd349 -e STRATEGY=pessimistic k6/reserve.js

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
    ✓ 'p(95)<500' p(95)=9.32ms

    http_req_failed
    ✓ 'rate<0.05' rate=0.00%


  █ TOTAL RESULTS 

    checks_total.......: 9874    197.476923/s
    checks_succeeded...: 100.00% 9874 out of 9874
    checks_failed......: 0.00%   0 out of 9874

    ✓ status is 201 or 409

    CUSTOM
    http_201_created...............: 100    1.999969/s
    http_409_conflict..............: 9774   195.476954/s

    HTTP
    http_req_duration..............: avg=4.27ms min=503µs   med=3.16ms max=84.21ms p(90)=5.75ms p(95)=9.32ms
      { expected_response:true }...: avg=4.27ms min=503µs   med=3.16ms max=84.21ms p(90)=5.75ms p(95)=9.32ms
    http_req_failed................: 0.00%  0 out of 9874
    http_reqs......................: 9874   197.476923/s

    EXECUTION
    iteration_duration.............: avg=4.37ms min=506.2µs med=3.23ms max=89.25ms p(90)=5.92ms p(95)=9.83ms
    iterations.....................: 9874   197.476923/s
    vus............................: 0      min=0         max=2  
    vus_max........................: 100    min=100       max=100

    NETWORK
    data_received..................: 3.9 MB 78 kB/s
    data_sent......................: 5.2 MB 105 kB/s




running (0m50.0s), 000/100 VUs, 9874 complete and 0 interrupted iterations
flash_sale ✓ [=================================] 000/100 VUs  50s  007.07 iters/s
```

## Invariant Verification Output

```text
PS E:\Engg\Projects\Flash-Sale-Ticketing-Engine> npx tsx scripts/verify-invariants.ts fe3344d3-7846-40f2-8f41-2d342bffd349
Event: FlashSale Launch Concert (fe3344d3-7846-40f2-8f41-2d342bffd349)
total_stock:        100
available_stock:    0
active_sold:        100 (100 reservations)
oversold:           0
available + active: 100 === 100 -> true
invariants_hold:    true
```
