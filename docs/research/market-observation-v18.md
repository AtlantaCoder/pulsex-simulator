# PulseX v1.8 — public-market observation

**Completed observation, not a reconstruction.** First successful response: **2026-12-25 10:27:30.604000 UTC**; last successful response: **2026-12-25 10:42:36.687000 UTC**. Measured on the same monotonic clock: **906.083 seconds** (15.101 minutes). UTC observation date 2026-12-25. This meets the requested 15-minute collection interval. An earlier interrupted attempt was excluded entirely. Collection was read-only using anonymous public data; there were no real trades, accounts, deposits, wallets, or instructions for affecting real instruments.

## Method and coverage

- Fixed purposive panel of 12 Solana pools chosen before measurement: meme-symbol search results and public trending results, recent and established, small/thin, quiet and high-activity. The panel is not random or representative of every memecoin or exchange. Names, contract/pool identifiers, wallet IDs, and individual transactions are deliberately omitted from this public report.
- DexScreener [public REST documentation](https://docs.dexscreener.com/api/reference), batched 12-pair lookup approximately once per 30 real seconds on a fixed monotonic schedule. Actual response timestamps, status, HTTP `Date`, cache `Age`, body digest and pair fields preserved privately. No retry/count multiplication or inference of missing rows.
- 30/31 valid responses; pair count min/max 12/12. Collection continued on schedule; unsuccessful requests (1) and identical responses were recorded rather than fabricated. Successful-response interval median 30.44 s, maximum 61.83 s. Response latency median 3,644.9 ms, maximum 13,728.0 ms. HTTP `Date` to receipt absolute difference median 0.449 s, max 1.068 s. Reported cache `Age` up to 29 s; absence of this header is not proof of freshness. HTTP timestamp is not an individual trade timestamp.
- 19 distinct sequential payload observations after excluding 11 identical consecutive body digests (19 unique overall). The aggregation below uses this sequence exactly. Same-pool repeated rolling-five-minute reports overlap in time and are **not summed** to estimate total trades. Mark-to-mark price returns use consecutive distinct-payload observations and actual elapsed monotonic time, not invented candles or exact 30-second returns.
- Auxiliary [GeckoTerminal public API](https://api.geckoterminal.com/docs/index.html) recent-trade and 1-minute OHLCV queries on four of those pools, covering established active, two new active, and quiet cohorts. The recent-trade endpoint returns up to its latest 300 events; superseded trade pages are incomplete in busy periods. SHA-256 opaque provider-event identifiers deduplicate repeated records, without retaining trader addresses in the auxiliary log. Only actual records timestamped within the primary window and fully contained provider 1-minute candles are used. No missing trade or bar is filled or inferred.

## Primary panel results

P95 is the linearly interpolated empirical 95th percentile. USD values are provider-reported and may reflect estimates, not execution prices or redeemable value. Missing provider values (including absent volume/change keys for inactive windows) are excluded, not treated as zeros.

| Metric | Observations | Minimum | Median | P95 | Maximum |
|---|---:|---:|---:|---:|---:|
| Provider-reported rolling 5m swaps | 228 | 0.0 | 2.0 | 836.2 | 1,079.0 |
| Rolling 5m buys | 228 | 0.0 | 0.0 | 454.6 | 575.0 |
| Rolling 5m sells | 228 | 0.0 | 1.5 | 397.0 | 504.0 |
| Rolling 5m volume, USD | 136 | 0.98 | 493.70 | 61,370.19 | 70,534.02 |
| Pool liquidity, USD | 228 | 2,492.23 | 52,223.00 | 2,016,756.83 | 2,023,910.52 |
| Reported market cap, USD | 228 | 2,349.00 | 479,086.50 | 215,784,769.00 | 215,784,769.00 |
| Reported FDV, USD | 228 | 2,349.00 | 479,086.50 | 305,133,265.00 | 305,133,265.00 |
| Reported rolling 5m mark change, % | 136 | -9.260 | 0.165 | 9.840 | 23.060 |
| Adjacent distinct-payload mark return, % | 216 | -7.023 | 0.000 | 1.998 | 12.503 |
| Absolute adjacent mark return, % | 216 | 0.000 | 0.000 | 3.745 | 12.503 |
| Actual adjacent distinct-payload interval, s | 216 | 30.341 | 51.151 | 89.221 | 89.221 |
| Per-pool observed peak-to-trough drawdown, % | 12 | -10.533 | -0.189 | 0.000 | 0.000 |
| Per-pool observed start-to-end mark return, % | 12 | -3.282 | 0.000 | 5.720 | 11.688 |
| Per-pool observed mark high/low range, % | 12 | 0.000 | 0.680 | 16.622 | 25.076 |

There were **92 / 228 (40.35%)** zero-swap rolling 5m observations. Adjacent sampled marks were unchanged **131 / 216 (60.65%)** of the time; absolute change ≥10% occurred **1 / 216** times. These observations contain both quiet and very active pools; overlapping windows and cached API snapshots mean observations are not statistically independent. Fast moves between reads can be missed.

## Actual trade/candle auxiliary results

26 successful recent-trade pages; 2 failed pages (timeouts or unavailable data). **1796** deduplicated provider-reported swaps with numeric USD value within the actual interval (1016 buy, 780 sell). These are a lower-bound sample of activity, not total turnover. Snapshot page truncation disproportionately affects very active pools. No wallet-level inference or complete-flow assertion is made.

| Auxiliary metric | Observations | Minimum | Median | P95 | Maximum |
|---|---:|---:|---:|---:|---:|
| Observed unique trade size, USD | 1796 | 0.000051 | 9.741 | 266.410 | 2,781.292 |
| Actual complete 1-minute close/open return, % | 14 | -6.412 | 0.100 | 8.407 | 10.309 |
| Actual complete 1-minute high/low range, % | 14 | 5.349 | 7.945 | 16.575 | 20.185 |
| Actual complete 1-minute volume, USD | 14 | 2,966.38 | 9,416.53 | 21,832.24 | 26,261.16 |

Provider OHLC: 14 fully contained bars; 2/4 successful OHLC pool requests, 2 timed out. The 14 eligible observations all came from one active pool; the successful quiet-pool response had no fully contained bars. Subject to provider reporting and potentially omitted inactive minutes; missing bars were not fabricated. This is separate from DexScreener mark-return data.

## Translation into an educational game

Observed regimes imply strong heterogeneity and genuine quiet periods rather than uniformly moving prices. Development should preserve causal synthetic trades, finite reserves/budgets, correlated but distinct activity and real OHLC aggregation from fictional fills. Compare the simulated baseline with the exact documented rolling 5m and actual-spacing return definitions, bearing in mind different sample sizes/liquidity scales. Stronger private stress scenarios intentionally explore fictional tail conditions beyond this short observed panel; they are not fitted real-market predictions, a promised increase/decrease, or instructions for causing a real-market event. The public source-news feed remains read-only and separate from the fictional market. Final synthetic test/benchmark evidence is in the release QA report.

**Limitations.** Short purposive sample, polling/cache/occasional network errors, overlapping rolling windows, recent-trade caps, provider-reported liquidity/cap, single network and non-independent observations. Neither continuous exchange tick coverage nor representativeness is claimed. No real-instrument recommendation, inferred manipulation strategy or forecast is derived. Raw recovery data was retained privately for audit; only anonymized aggregate values are committed to the project.
