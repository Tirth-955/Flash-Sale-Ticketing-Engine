# Benchmark — `atomic` Strategy (conditional `UPDATE`)

**Headline:** Sold **100 of 100** tickets (**0 oversold**, `invariants_hold: true`), `22.72 ms` p95 latency.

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

## Summary Metrics

| Metric | Value |
| --- | --- |
| Total requests (`http_reqs`) | `9,874` |
| Throughput | `197.48 req/s` |
| HTTP 201 (`http_201_created`) | `100` |
| HTTP 409 (`http_409_conflict`) | `9,774` |
| Unexpected 5xx | `0` |
| p95 latency (`http_req_duration`) | `22.72 ms` |
| Final `available_stock` | `0` |
| Active sold (`PENDING` + `CONFIRMED`) | `100` |
| **Oversold tickets** | **`0`** |

## Raw k6 Summary

```text
PS E:\Engg\Projects\Flash-Sale-Ticketing-Engine> k6 run -e BASE_URL=http://localhost:3000 -e EVENT_ID=fe3344d3-7846-40f2-8f41-2d342bffd349 -e STRATEGY=atomic k6/reserve.js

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
    ✓ 'p(95)<500' p(95)=22.72ms

    http_req_failed
    ✓ 'rate<0.05' rate=0.00%


  █ TOTAL RESULTS 

    checks_total.......: 9874    197.479457/s
    checks_succeeded...: 100.00% 9874 out of 9874
    checks_failed......: 0.00%   0 out of 9874

    ✓ status is 201 or 409

    CUSTOM
    http_201_created...............: 100    1.999995/s
    http_409_conflict..............: 9774   195.479462/s

    HTTP
    http_req_duration..............: avg=6.53ms min=310µs med=4.32ms max=79.17ms p(90)=10.61ms p(95)=22.72ms
      { expected_response:true }...: avg=6.53ms min=310µs med=4.32ms max=79.17ms p(90)=10.61ms p(95)=22.72ms
    http_req_failed................: 0.00%  0 out of 9874
    http_reqs......................: 9874   197.479457/s

    EXECUTION
    iteration_duration.............: avg=6.75ms min=310µs med=4.49ms max=79.17ms p(90)=10.69ms p(95)=22.72ms
    iterations.....................: 9874   197.479457/s
    vus............................: 0      min=0         max=8  
    vus_max........................: 100    min=100       max=100

    NETWORK
    data_received..................: 3.9 MB 78 kB/s
    data_sent......................: 5.2 MB 104 kB/s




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
