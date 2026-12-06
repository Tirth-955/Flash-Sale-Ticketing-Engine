# Benchmark — `naive` Strategy

**Headline (latest run):** Sold **105 of 100** tickets (**5 oversold**, `invariants_hold: false`) — the check-then-act race reproduced again under load. p95 `4.52 ms`.

An earlier run sold **102 of 100** (**2 oversold**) and is kept below as historical data.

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

## Fresh Run (current session)

| Metric | Value |
| --- | --- |
| Total requests (`http_reqs`) | `9,874` |
| Throughput | `197.47 req/s` |
| HTTP 201 (`http_201_created`) | `105` |
| HTTP 409 (`http_409_conflict`) | `9,769` |
| Unexpected 5xx | `0` |
| avg | `2.15 ms` |
| med | `1.80 ms` |
| p90 | `3.44 ms` |
| p95 | `4.52 ms` |
| p99 | `9.22 ms` |
| max | `98.5 ms` |
| Final `available_stock` | `0` |
| Active sold (`PENDING` + `CONFIRMED`) | `105` |
| **Oversold tickets** | **`5`** |

> The naive path is the **fastest** of the three (p95 `4.52 ms`) because it takes no lock and runs no transaction — and that is exactly why it is wrong. Speed here is bought by skipping correctness.

## Raw k6 Summary — Fresh Run

```text
PS E:\Engg\WebDev\Github-Public\Flash-Sale-Ticketing-Engine> k6 run --summary-trend-stats="avg,min,med,p(90),p(95),p(99),max" `
>>   -e BASE_URL=http://localhost:3000 `
>>   -e EVENT_ID=fe3344d3-7846-40f2-8f41-2d342bffd349 `
>>   -e STRATEGY=naive k6/reserve.js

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
    ✓ 'p(95)<500' p(95)=4.52ms

    http_req_failed
    ✓ 'rate<0.05' rate=0.00%


  █ TOTAL RESULTS

    checks_total.......: 9874    197.472713/s
    checks_succeeded...: 100.00% 9874 out of 9874
    checks_failed......: 0.00%   0 out of 9874

    ✓ status is 201 or 409

    CUSTOM
    http_201_created...............: 105    2.099923/s
    http_409_conflict..............: 9769   195.37279/s

    HTTP
    http_req_duration..............: avg=2.15ms min=306.3µs med=1.8ms  p(90)=3.44ms p(95)=4.52ms p(99)=9.22ms  max=98.5ms
      { expected_response:true }...: avg=2.15ms min=306.3µs med=1.8ms  p(90)=3.44ms p(95)=4.52ms p(99)=9.22ms  max=98.5ms
    http_req_failed................: 0.00%  0 out of 9874
    http_reqs......................: 9874   197.472713/s

    EXECUTION
    iteration_duration.............: avg=2.45ms min=306.3µs med=2.02ms p(90)=3.99ms p(95)=5.39ms p(99)=10.42ms max=121.27ms
    iterations.....................: 9874   197.472713/s
    vus............................: 0      min=0         max=2
    vus_max........................: 100    min=100       max=100

    NETWORK
    data_received..................: 3.9 MB 78 kB/s
    data_sent......................: 5.2 MB 104 kB/s




running (0m50.0s), 000/100 VUs, 9874 complete and 0 interrupted iterations
flash_sale ✓ [=================================] 000/100 VUs  50s  007.07 iters/s
```

## Invariant Verification Output — Fresh Run

```text
PS E:\Engg\WebDev\Github-Public\Flash-Sale-Ticketing-Engine> npx tsx scripts/verify-invariants.ts fe3344d3-7846-40f2-8f41-2d342bffd349
Event: FlashSale Launch Concert (fe3344d3-7846-40f2-8f41-2d342bffd349)
total_stock:        100
available_stock:    0
active_sold:        105 (105 reservations)
oversold:           5
available + active: 105 === 100 -> false
invariants_hold:    false
```

## Earlier Run (historical, different session)

Raw output was not captured for this run; only the summary was kept.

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

> The earlier p95 (`675.87 ms`) is an outlier compared with the fresh run (`4.52 ms`) and is not used in the head-to-head comparison. Both runs agree on the important part: the naive strategy oversells.
