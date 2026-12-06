# Benchmark — `naive` Strategy (the oversell proof)

**Headline:** Under load, the naive strategy sold **103 of 100** tickets (**3 oversold**, `invariants_hold: false`). This is the "before" evidence for the project: the check-then-act race reproduces naturally, with no artificial delay added.

## Environment & Configuration

| Setting / Spec | Value                                                                       |
| -------------- | --------------------------------------------------------------------------- |
| CPU            | 12th Gen Intel(R) Core(TM) i5-12500H (2.50 GHz)                             |
| RAM            | 16.0 GB (15.6 GB usable)                                                    |
| Strategy       | `PURCHASE_STRATEGY=naive`                                                   |
| Rate limiter   | `RATE_LIMIT_ENABLED=false`                                                  |
| `DB_POOL_MAX`  | `10` (from `src/db/db.ts`)                                                  |
| Event ID       | `fe3344d3-7846-40f2-8f41-2d342bffd349`                                      |
| Initial stock  | `100`                                                                       |
| Load profile   | `ramping-arrival-rate` (`50 → 100 → 250 → 500 → 0` req/s, max 500 VUs, 50s) |

## Load Test Results

| Metric                           | Value                    |
| -------------------------------- | ------------------------ |
| Total requests (`http_reqs`)     | `9,874`                  |
| Throughput                       | `197.48 req/s`           |
| HTTP 201 (`http_201_created`)    | `103`                    |
| HTTP 409 (`http_409_conflict`)   | `9,771`                  |
| Unexpected 5xx                   | `0`                      |
| avg                              | `2.12 ms`                |
| min                              | `0.32 ms`                |
| med                              | `1.80 ms`                |
| p90                              | `3.55 ms`                |
| **p95**                          | **`4.48 ms`**            |
| p99                              | `9.46 ms`                |
| max                              | `77.56 ms`               |
| Check pass rate (`201` or `409`) | `100%` (`9,874 / 9,874`) |

## Invariant Verification (after the run)

| Check                                 | Value                      |
| ------------------------------------- | -------------------------- |
| `total_stock`                         | `100`                      |
| `available_stock`                     | `0`                        |
| Active sold (`PENDING` + `CONFIRMED`) | `103` (`103 reservations`) |
| **Oversold tickets**                  | **`3`**                    |
| `available_stock + active sold`       | `103`                      |
| Equals `total_stock`?                 | **`false`**                |
| `invariants_hold`                     | **`false`**                |

## What This Shows

The naive path is the **fastest** of the three strategies (p95 `4.48 ms`) because it takes no row lock and runs no transaction. That speed is bought by skipping correctness: 103 tickets were reserved against 100 available, and the final `available_stock` still reads `0`, so the database looks healthy while three extra reservations exist.

The exact interleaving that causes this is walked through in [`docs/race-condition.md`](../race-condition.md). The same run after the fix (pessimistic and atomic) sells exactly 100 of 100 — see [`docs/benchmarks/comparison.md`](./comparison.md).

## Caveats

- Numbers are from one laptop and are a **relative comparison**, not production capacity.
- p95 here is averaged over the full 50 s ramp, which spends most of its time below 250 req/s.
