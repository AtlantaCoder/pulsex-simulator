# PulseX v1.8 — independent QA evidence

**Astra 6.2 Ultra — independent QA.** Results from actual execution, using the exact release bytes.

## Exact artifacts

- Offline SHA-256: `d9c1a84dc8a0e9dd50f6939bd7b173f73f4a8bb84b9a190960e911d9d0ec01fe`
- Pages SHA-256: `25926fa0215aa2dfee2c2d53422d6463c4a91b844f98cd76580781c76d635fb2`
- Authentic previous v1.7.1 HTML SHA-256: `1ef9b537e144b4b51db7fb3bcb7d36f3f311c05ccb0ea8df869dbf8bdf86519c`

## Stress scenarios and market validity

Fixed four seeds × two directions × three strengths, 300 SIM seconds, same fictional private listing/initial market age. Same-seed unmodified control. All 24 scenarios had different actual funded fills; no immediate mark, volume, reserve, or balance mutation; no pre-event effects. All 336 funded NPCs per tested pool retain nonnegative cash/tokens and causal profiles/decisions. OHLC volumes and close match actual tape. All five durations and shared cooldown/expiry, idempotency, invalid payloads, and 16-event limit verified. Historical crowd-4 tape, full-sized sale receipts, guest bonus and position state retained; a new crowd-5 full sale succeeded.

**Illustrative requested bands are not promised outcomes.** For dump rows positive directional magnitude means a decline; negative means the actual price rose. End is after 300 SIM seconds; peak is the most extreme actual mark during that window.

|Direction / strength|Requested magnitude|End observed range|Peak observed range|End in band|Peak in band|Reached lower limit at peak|Actual funded fills|Tag-associated fills|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|pump-normal|100–500%|41.55…428.68%|136.72…501.94%|2/4|3/4|4/4|3981|2105|
|pump-strong|500–2000%|75.68…888.51%|633.60…2469.17%|2/4|3/4|4/4|7601|4507|
|pump-extreme|2000–50000%|89.19…828.40%|1749.80…8616.90%|0/4|3/4|3/4|11647|7559|
|dump-normal|30–60%|-84.27…49.69%|1.44…59.51%|1/4|2/4|2/4|3487|1852|
|dump-strong|70–95%|5.79…70.38%|47.37…91.84%|1/4|2/4|2/4|6763|4204|
|dump-extreme|95–99.9%|2.91…62.84%|72.10…96.75%|0/4|1/4|1/4|12445|8754|

## Comparable synthetic panel

Fixed 12 listings surviving the full 900-SIM-second panel. Selected evenly from sorted eligible IDs, not cherry-picked by market action. Rolling5m counts overlap, reported per observation only. Both exact 30s and non-overlapping 60s returns included because deduplicated public intervals are irregular. Compared timings are synthetic; liquidity in fictional SIM, not real currency.

|Metric|Simulation|
|---|---:|
|Rolling 5m swap count min / median / p95 / max|0 / 21 / 679 / 946|
|Absolute 30s price change % min / median / p95 / max|0 / 0.009939 / 4.217 / 9.58|
|Absolute 60s price change % min / median / p95 / max|0 / 0.1631 / 4.858 / 16.59|
|Liquidity in SIM min / median / p95 / max|4.238 / 3514 / 1.423e+05 / 1.423e+05|
|Rolling count zero fraction|39.0%|
|30s mark unchanged fraction|43.9%|
|30s absolute change ≥10%|0.00%|
|60s mark unchanged fraction|41.7%|
|60s absolute change ≥10%|1.67%|
|Actual tape re-sums matched|93|
|Unique funded NPC IDs|40320|
|Unique actors executing over 10s / 60s|5441 / 15300|
|Actual 60s fills|34926|

Node cold snapshot 14211.8 ms; 30 warm snapshot+chart p50 57.1 ms, p95 139.1 ms; post-GC heap 73.4→75.2 MiB. Measured on the shared cloud host while release checks/build were concurrently running; short run, not proof of no memory leaks, physical-device speed, hosted field CWV or FPS.

## Actual Chromium smoke/migration

|Viewport|Stress scenario|Previous state/browser reload|Chart first ready|Max startup long task|Actual linked NPC rows|Actual news source cards|Unexpected outbound / console errors|
|---|---|---:|---:|---:|---:|---:|---:|
|390×844|pump extreme, 300 SIM s|13033ms|1022ms|539ms|44|10|0 / 0|
|1366×768|dump strong, 180 SIM s|15164ms|1659ms|626ms|24|10|0 / 0|

Browser tests used exact v1.7.1 HTML and a fixture generated through its actual source ledger, not the user’s wallet. Guest balance/bonus, five authentic old receipts (including full sell over old cap), held custom position, private posts and prior scenarios, research notes and old replay model were preserved. New full sale settled and survived reload, old tape remained exact under crowd-4. New private launch delivered registered scenario to 40,992 distinct NPC accounts (122 pools × 336); actual trades and NPC psychology visible, positive-net exact sell still available. Six fictional idea templates fill a draft only; selecting one never creates a token or changes the wallet. Real news is separately labeled REAL, dated and sourced; inspecting it did not alter either wallet or private Studio. Offline runtime performed no outside requests. Both viewports were visually inspected; no horizontal overflow in scenarios. Non-blocking cosmetic issue: the custom coin chart can show identical theme/context chips twice. No functional defect observed in this flow.

## Hosted source boundary (local browser interception)

Local interception of exact prepublication Pages origin and fixed raw URL. Replayed the normalized initial actual public feed bytes from the verified collector. No outside traffic, no actual refresh network claimed.

- Fixed GET requests: 4; actual configured refresh timer: 900000 ms (registered callback manually invoked and fetched once, not a 15m browser wait). Fresh blank guest controls 14697ms, maximum startup long task 642ms in intercepted desktop Chromium. No credentials or order payload. Invalid reply kept prior feed. Deliberate external domain and wrong raw URL path blocked by CSP; no unexpected outbound attempts, no unrelated console errors.
- This is a deterministic interception test of exact Pages bytes before release, **not** evidence of successful public refresh or live market feeds.

## Evidence files

- [`stress-v18-engine.json`](./stress-v18-engine.json)
- [`stress-v18-synthetic-panel.json`](./stress-v18-synthetic-panel.json)
- [`stress-v18-mobile.json`](./stress-v18-mobile.json)
- [`stress-v18-desktop.json`](./stress-v18-desktop.json)
- [`stress-v18-hosted-news.json`](./stress-v18-hosted-news.json)
- [`v18-real-news-1366.png`](../screenshots/v18-real-news-1366.png)
- [`v18-real-news-390.png`](../screenshots/v18-real-news-390.png)
- [`v18-stress-chart-1366.png`](../screenshots/v18-stress-chart-1366.png)
- [`v18-stress-chart-390.png`](../screenshots/v18-stress-chart-390.png)
- [`v18-stress-npc-1366.png`](../screenshots/v18-stress-npc-1366.png)
- [`v18-stress-npc-390.png`](../screenshots/v18-stress-npc-390.png)
- [`v18-stress-receipt-1366.png`](../screenshots/v18-stress-receipt-1366.png)
- [`v18-stress-receipt-390.png`](../screenshots/v18-stress-receipt-390.png)

## Comparison with independently observed public market

Actual observation 2026-12-25 10:27:30.604 to 10:42:36.687 UTC (906.082779 real seconds), fixed 12 Solana pools. Of 31 requests, 30 HTTP 200, 19 distinct public response payloads, eleven cached duplicates, one timeout. Rolling five-minute windows overlap; counts are not added as total transactions. Adjacent distinct-payload mark samples have irregular 30.34–89.22s intervals (median 51.15s), not exact 30s or 60s bars. Public percentiles use linear interpolation; the synthetic panel uses nearest-lower empirical order statistics. These quantiles are approximate comparisons, not a precision-fit or prediction.

|Metric|Actual public panel|Simulated independent panel|
|---|---:|---:|
|Rolling 5m swap count min/median/p95/max|0 / 2 / 836.2 / 1079|0 / 21 / 679 / 946|
|Rolling count zero share|40.35%|38.98%|
|Adjacent mark absolute return median/p95/max|0 / 3.7454 / 12.5029% (irregular)|0.1631 / 4.858 / 16.59% (non-overlap SIM 60s)|
|Adjacent mark unchanged share|60.65%|41.67% (SIM 60s)|

Actual liquidity USD $2,492–$2,023,911 is not a transferable SIM amount or a forecast; the small fixed public sample cannot establish universal market behavior. The optional extreme simulated stress settings intentionally extend beyond the observed fifteen-minute public sample (maximum observed public peak-to-trough drop 10.53%). See the independent [public observation report](../research/market-observation-v18.md) and its data/methods. Liquidity in fictional SIM is not equivalent to actual US-dollar liquidity. No real trading, payment, account/wallet integration, or external market order was used in these QA tests.
