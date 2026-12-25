# Synthetic calibration comparison, release 1.2

Reproduce `node --import tsx engine/market-comparison.mjs`. Actual measured aggregate observation: [market observation](market-observation.md). Actual 31 seeded snapshots of 120 fictional lanes at 30 simulated-seconds cadence, 3,720 rows and 258 distinct generated pairs; recurring pair IDs used for returns. Observation measured 745 real pair rows from two purposive selection lists, not a population-wide random sample. Pair ages differ (game time compresses project lifecycles), trade selection differs, source prices are provider-rounded and can be cached. SIM credits are nonredeemable; USD comparisons are numerical scales only, not conversion rates. Floating mark noise below 1e-8 percentage points is treated as unchanged.

| Metric | Observed public API | Fictional 1.2 |
|---|---:|---:|
| 5m trade counts, median/p75/p90/p95 | 3 / 28 / 243.2 / 1318 | 2.0 / 19.0 / 241.0 / 1138.1 |
| 5m trade counts maximum | 2,756 | 3,748 |
| Zero-count 5m windows | 35.44% | 29.52% |
| Median buy count share among active windows | 60.0% | 53.27% |
| Liquidity / cap median (source known subset) | 0.1793 | 0.1533 |
| Market cap median | 25,298 USD | 20,670 SIM |
| Liquidity median (source known subset) | 28,748 USD | 2,716 SIM |
| Volume5m / liquidity median | 0.01287 | 0.00213 |
| Window average quote size proxy (positive-count rows only) | 18.05 USD | 5.47 SIM |
| 30s absolute mark change p90/p95/p99 | 2.81 / 6.46 / 14.63% | 1.23 / 3.50 / 15.79% |
| Unchanged quoted price, consecutive snapshots | 74.54% | 61.55% |

## Conditional activity

| Cohort | Observed median/p95 count / 5m | Simulated median/p95 count / 5m (rows) |
|---|---:|---:|
| Age <1h | 1 / 2514.4 | 3.0 / 1238.2 (2614) |
| Age 1–24h | 3.5 / 465.25 | 0.0 / 165.0 (734) |
| Age ≥24h | 3 / 105 | 0.0 / 5.5 (372) |
| Liquidity <10k | 1 / 33 | 1.0 / 619.1 (2544) |
| Liquidity 10k–100k | 10 / 2231 | 2.0 / 1620.9 (802) |

This matches broad activity heterogeneity and tail order of magnitude; it is **not** a precise statistical fit. Relative volume and ordinary 30-second p90/p95 are lower than the sampled venue; the fictional market has intentionally smaller/deeper/safer pools in different proportions and does not model venue-specific routing, liquidity algorithms or slippage in USD. Young-vs-mature counts should not be interpreted literally because the simulation accelerates lifecycle. Source venue intra-second prices were not measured.

## Tail and candle checks

The ordinary/rare-regime combined 900-second sample produced 4 projects with a ≥50% peak-to-later-trough decline (including 1 ≥99%). Maximum sampled trough-to-later-peak runup was +296.88%; a tenfold increase was not present in this particular default sample. Deliberately selected 1,000-lane viral and adverse scenario cohorts sampled for 3,600 simulated seconds at 30-second intervals produced a +3911.91% trough-to-later-peak runup and −99.668% peak-to-later-trough decline respectively. These are synthetic stress checks, not observations on DexScreener and not estimates of these events’ real frequency. Reproduce and inspect the exact seeds/ticks in [causal benchmark results](../../engine/causal-benchmark-results.json) (`node --expose-gc --import tsx engine/causal-benchmark.mjs`).

From 1034 sampled one-second bars across activity quantiles, 113 had real shadows and 835 were genuine zero-volume intervals; zero-volume intervals with a non-flat mark: 0. Prior 1.1 sample reported no wicks and no zero-volume bars; the v1.2 bar sample is stratified differently, but demonstrates the repaired event-causal behavior rather than independently drawn noise. Actual player fills are private simulator events, not real exchange transactions.

Raw synthetic aggregate data: [comparison JSON](v12-market-comparison.json). See also [legacy simulator baseline](v11-legacy-baseline.json). Performance timings in comparison JSON are shared-machine measurements, not guaranteed frame rate.
