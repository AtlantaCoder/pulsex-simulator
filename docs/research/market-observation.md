# PulseX: completed DexScreener market observation (read-only research)

## Provenance and timing

- Originally requested Axiom; its Pulse and Explore Discover links required account sign-up/login. No Axiom market samples were obtained. The user expressly selected DexScreener as the alternate source.
- Observed live public API data from 2026-12-25 **06:37:26.185 UTC to 06:52:35.078 UTC**, equivalent to 09:37:26.185–09:52:35.078 UTC+3. Monotonic elapsed time **908.893 seconds (15 minutes 8.893 seconds)**. One uninterrupted process took scheduled 30-second snapshots, allowing network-response latency; actual gaps median 29.69 s, min 8.17 s, max 53.36 s. No process restart or failed poll. There were 31 successful snapshot batches and 48 HTTP 200 requests, including profile/boost selection. This is measured live sampling, not every transaction or every second.
- Primary source: [DEX Screener API reference](https://docs.dexscreener.com/api/reference). Documented endpoints `GET https://api.dexscreener.com/token-profiles/latest/v1`, `GET https://api.dexscreener.com/token-boosts/top/v1`, and `GET https://api.dexscreener.com/tokens/v1/solana/{comma-separated-token-addresses}` (at most 30 addresses, pair endpoint 300 requests/min; profile/boost endpoints 60/min). The process made ~2 pair requests/min and ~1 profile request/min, below those limits. No request involved a login, wallet, order or payment. The public GUI `https://dexscreener.com/solana` remained behind a Cloudflare security verification loop (browser 403, one allowed verification attempt). No visible tape or chart data was obtained, and no further bypass attempts were made. The official separately documented API was accessible.
- Cohort: baseline 15 recent Solana profile entries and 10 most-boosted Solana entries, deduplicated; add recent first five profile entries on refresh each minute, highest known USD-liquidity listed pair per base token per sample. These are selection proxies (recent profile does not mean new launch, paid boost does not mean organic popularity). API PairCreatedAt is used for age. The sample is not random, covers only Solana pairs from those cohorts, and is not representative of the entire memecoin market; repeated rolling windows overlap.
- 745 pair rows (31 snapshots), 25 distinct pairs/base tokens, 24 complete trajectories, 1 pair first seen on the last poll after a profile refresh. That new pair was reported created at 06:43:59 UTC (within window); no precise launch rate can be inferred. No token name/address or market quote from the research is needed in the game itself. Raw JSONL captures request timestamps, HTTP status, cache headers, pair ID and returned numerical fields; companion statistics JSON and two scripts support private reproducibility. Raw market data is **not licensed here for republication** and should remain private; cite and publish only aggregate methodology and observations. See [API Terms & Conditions](https://docs.dexscreener.com/api/api-terms-and-conditions).

## Measured aggregate results

These statistics pool repeated **pair snapshots**, not independent transactions, except where explicitly noted. Percentiles use linear interpolation. Missing numeric values are excluded, not converted to zero.

| Metric | Observation |
|---|---|
| Reported rolling 5m buy+sell counts (745 rows) | median 3; p75 28; p90 243.2; p95 1,318; maximum 2,756. As an average rate over the rolling window, 0.6/min median, 263.6/min p95, max 551.2/min. |
| Activity quiet vs burst | 264/745 zero-count windows (35.44%); 220/745 with 1–9 trades; 4 distinct pairs ever had ≥500 reported trades in the preceding 5m. Among ≥500/5m rows, median 2,076. 370/745 had both buy and sell counts positive. |
| Buy fraction | For 481 positive-count rows, median 0.60, p25 0.471, p75 0.736. Count fraction, not trade notional imbalance. |
| Rolling volume 5m (481 reported rows) | USD median $302.58, p25 $34.24, p75 $1,484.35, p90 $30,863.85, p95 $43,910.22, max $129,191.69. |
| Rolling volume / count (481 positive-count reported rows) | Proxy for *average* USD volume per counted trade in each rolling window: median $18.05, p10 $1.43, p75 $39.44, p95 $81.65, max $150.55. Not an individual order-size distribution. |
| Known liquidity (434 rows, 311 missing) | USD min $526.34, p25 $12,971.09, median $28,748.34, p75 $38,055.22, p95 $82,618.15, max $82,970.25. Null liquidity is unknown, not zero. |
| Reported market cap (745 rows) | USD min $1,747, median $25,297.89, p75 $172,338, p95 $390,132, max $1,425,508. |
| Liquidity / market cap (434 reported rows) | median 0.1793, p10 0.0582, p90 0.8473. Not an identity in every real venue. |
| 5m volume / known liquidity (344 rows) | median 0.01287, p90 1.239, p95 2.054, max 3.489. This is turnover relative to liquidity, not price impact. |
| Same-pair near-30s price change (648 consecutive pairs of observations 15–45 s apart) | 74.54% had unchanged *displayed* prices; absolute change p90 2.81%, p95 6.46%, p99 14.63%. 22/648 at least 10% magnitude; 1 at least 25%; none at least 50%; min/max signed change −17.28% / +41.41%. Real inactivity, quote precision and provider caching can all explain unchanged samples. |
| Full-window P0→Pend (24 baseline pairs with ≥90% coverage) | min −12.68%, median 0%, max +65.02%; sampled peak-to-trough drawdown down to −25.55%, sampled trough-to-subsequent-peak runup up to +69.82%. True intra-sample extrema unavailable. |
| API-reported rolling price change fields (lookbacks, not event samples) | 5m min −32.75%, max +256.0% (476 reported rows); 1h min −86.06%, max +963.0% (633 rows). These include history preceding acquisition and must not be confused with directly observed 15m endpoints. |

Age cohorts in the sample: <1h: 104 rows, median 1 swap/5m, p95 2,514.4, 5 distinct pairs; 1–24h: 486 rows, median 3.5, p95 465.25, 16 pairs; ≥24h: 155 rows, median 3, p95 105, 5 pairs. A pair may pass from one age group to another during the window. Known liquidity < $10k: 93 rows (3 pairs), median 1 and p95 33 swaps/5m. Known liquidity $10k–100k: 341 rows (11 pairs), median 10 and p95 2,231 swaps/5m. No ≥$100k-known-liquidity pair in this selected cohort.

## Design implications for the **fully fictional** simulation

1. Heterogeneity is more important than simply increasing every token's noise. Use long-lived low/quiet/dormant phases, organic activity and occasional high-rate event bursts. Starting rates and transition intensities should produce roughly the broad order-of-magnitude ranges of the measured rolling counts. A practical synthetic fixture might cover near-zero intensity, ordinary 1–100 per 5m, and rare 500–2,750+ per 5m activity. Don't calibrate exact arrival interarrival distributions from rolling windows.
2. Event flow should drive price through changing reserve depth. Distinguish low-depth and mature pools, and compare the simulator's derived market cap/liquidity ratios against the reported range rather than mapping missing liquidity to zero. Use reserve-consistent OHLC, buy/sell counts, volume, price and impact. Snapshot data cannot establish the exact mechanism or causal role of a whale; model whale-sized trades, FOMO/panic, pauses and liquidity shocks as transparent synthetic NPC story mechanisms.
3. For validation, sample a fictional 15m run on the same broad cadence, calculate same-pair signed/magnitude returns and 5m rolling trade/volume statistics, and compare distributions with the observed aggregate, not just extrema. Expect zeros and sparse tokens alongside meaningful short-window tails. Make 50–99% lifetime drops / hundreds-percent growth / rug-like liquidity failures separately specified **synthetic defensive scenarios** as requested, not claimed measured 15m event rates. The rolling 1h lookbacks show comparable magnitude can occur but do not identify an event or its cause.
4. Unit-test exact candle construction directly from simulated fills (open first, high/low extrema, close last, volume sum, chronological order, deterministic interval bucket and no filling flat bars with fake trades). This is a simulation invariant; source research could not verify source candle microstructure. Use 1s, 5s, 15s, 30s, 1m, 5m, 15m, 1h and reconcile derived price, capitalization and volumes, rather than generating a standalone chart. Simulated user positions/cash remain isolated and nonredeemable; no real identifiers, money, trade APIs or external wallet integration.

**Unmeasured:** exact timestamps/counts of individual swaps, per-trade sizes, actual OHLC and intra-second tails, whale identities, causal FOMO, actual rug pulls, precise market-wide launch count or manipulation/fraud rates. A 15-minute API sample cannot estimate rare-event probabilities confidently. Source pair response cache headers advertise max-age=30; profile/boost cache max-age=60. No real trading advice, orders or inference about the appropriateness of actual tokens.

## Independent visible-dashboard cross-check

A second agent observed the public [Solana pairs dashboard](https://dexscreener.com/solana) successfully, concurrently with the API sample, from 06:37:24.495 to 06:52:32.805 UTC (908.310 seconds). This was a separate browser session from the API observer’s unsuccessful GUI attempt. Five purposively selected pairs of differing activity/age were monitored in 58 sample sets (290 pair readouts), nominal 15-second cadence. Largest actual sampling gap: 29.452 seconds. Raw identifiers and displayed quotes are omitted here.

| Cohort | Sampled high/low − 1 | Unchanged sampled steps of 57 | Max sampled drawdown |
|---|---:|---:|---:|
| young, high activity (3h) | 31.60% | 0 | −24.01% |
| mature, low activity (2y) | 0.15% | 55 | −0.03% |
| established, active (2y) | 18.50% | 10 | −5.79% |
| mature, deep liquidity, sparse updates (3y) | 11.00% | 54 | −0.13% |
| intermittently active (2d) | 7.87% | 35 | −5.47% |

The active young pair had a largest sampled downward move −15.90%, followed later by a partial +6.64% recovery. A quiet mature quote stayed unchanged in successive samples for approximately 460 seconds before a +10.72% sampled step. In a separate 76.871-second dense interval the young pair’s displayed rolling transaction count rose by 85 while just 13 distinct prices were visible. These observations show different display rates, not individual swap times or causes. The dedicated individual-pair trade/candlestick page required security verification; individual trade sizes/sides and true intrabar extremes were not observed on that view. No new claims about actual traders are made.
