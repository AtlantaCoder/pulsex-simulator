# PulseX simulation kernel

A pure TypeScript simulation of an invented observation market. It does not import network, wallet, exchange, payment, gambling or cryptography APIs. There is no independent random price walk; reserve-changing simulated swaps create the mark. Private player orders change only the player’s own simulated market view, never other players or the baseline world. The mathematical model is a game, not a financial model or a mechanism for predicting real-world prices.

## Public API

```ts
import {createMarket, TIMEFRAMES, SCENARIOS} from './src/index';
const world = createMarket('studio-04', {count:120, scenario:'comeback'});
const initial = world.snapshot();
world.step(30);          // 30 simulated seconds
world.seek(14);          // exact deterministic rewind; no wall-clock dependency
const c = world.snapshot().coins[0];
world.detail(c.id);      // participants, activity, events, developer, related news and resolved cases
world.candles(c.id,'15S',120);
world.newsById(c.newsIds[0]);         // archive or live story; no access to future stories
world.investigationKind(initial.cases[0].id);
```

All price values use fictional simulation units, time fields use UTC Unix **seconds**, share fields are percentages in 0–100, and no price or evidence is read from the internet. Coin and case identifiers include a seed fingerprint; archived IDs survive rotation. The code clips the seed at 128 characters, at 1–1,000 active coins, and at whole ticks 0–2,147,483,647. Server APIs impose their own tighter limits. For exact reproducibility keep seed, count, scenario, engine revision and tick. AMM marks preserve reserve-ratio precision; numeric labels are formatted for presentation. Wallet settlement remains bounded by cent and lot quantization.

## How a market develops

- Each seeded story cohort has a publication time. Related NPC developers create up to three projects after staggered delays. A report can initially have **no** associated coins. A shared story carries an author, propagation timeline, partial reply sample, reach and credibility; some are later corrected. These updates are fictional synthetic data, not social posts by real users.
- A project population has fixed-size active lanes. Finite, differently paced lifecycles release their spots to new projects. Prior generations remain reconstructible by ID, even after they leave the live board. Names and avatar seeds are procedural; some deliberately similar projects represent case evidence.
- Attention, community dynamics, lifecycle, fictional liquidity, holder concentration and participant types influence seeded demand, trade intensity and signed aggregate flows. The reserve model, not an independently specified price curve, generates mark movement. Scenarios include growth, viral, fade, panic, recovery, sideways, abandoned, fraud exposed and comeback. Evidence events alter fictional activity and liquidity; LP depth revisions preserve the existing marginal quote. Some projects show normal variation **without** an investigation.
- Nine fictional archetypes use distinct roles and action descriptions. Early activity includes a fictional launch-time sniper. Actual simulated swaps carry identity, side, quantity, average execution price, mark after swap and quote notional; the bounded detail tape reports these events instead of invented independent cadence rows. Participant percentages describe modeled concentration, not every holder’s ledger.
- Market time is derived from the canonical clock, not the number of opened tabs or player clicks. Bounded windows with seeded clustered arrivals, distinct flows and cumulative reserve counters make direct time jumps possible without stepping every skipped second. Exact events can be regenerated for the selected coin’s chart or tape. Seed mixing is non-cryptographic generation and never used for server authentication.
- Nine investigation patterns cover disappearing reserves, developer silence, artificial popularity, a false community, unverified headlines, clones, concentration, inconsistent counters and engagement disappearance. Case evidence fixes the timeline at resolution. One plausible answer corresponds to the specific confirmed observation; other warning signs may warrant investigation but are not evidence of this particular finding. Scoring is a teaching device. With a public deterministic engine this is **not** anti-cheat for a competitive or monetary reward system; the server does not trust a submitted score.

## Candle semantics and memory

A candle is aligned to the requested UTC frame: first actual post-swap marginal mark, maximum/minimum of the same ordered post-swap marks, latest observed close, and **additive** simulated quote volume. A genuinely empty interval carries its prior mark, flat with zero volume; it is not a fabricated trade. Lower nonempty frames aggregate back to their enclosing frame, including volume (empty carried bars are ignored for nonempty-range extrema). Execution tape prices are average fill prices, not the marginal mark; the chart explicitly states that basis. A partially observed last candle is distinct from a sealed historical candle; scrubbing backward never shows future data. Sparse trading intervals contain flat carried marks with zero new activity, not invented movements. The baseline uses bounded deterministic lifetime windows supporting indexed random access; mature long-lived projects have fewer trades per elapsed unit because simulated interest fades and per-window load is capped. Young coins therefore have fewer daily candles, intentionally.

Coin detail and saved-frame replays regenerate as needed. Only capped recent specs, sealed candles, the latest snapshot and per-spec small caches are retained. The public snapshot caps the news board at 180 and resolved cases at 150; direct archive lookup remains available outside these windows. Clock transport can send seed, count and tick, not all 1,000 market objects.

## Reproduce checks

- `npm test -- engine/engine.test.ts`
- `node --expose-gc --import tsx engine/benchmark.mjs`

See [causal-benchmark-results.json](causal-benchmark-results.json) for the current model’s measured 120/1,000-lane update timings and synthetic selected stress paths, and [the calibration comparison](../docs/research/calibration-comparison.md) for precise comparisons with aggregate observations. The previous benchmark remains legacy evidence, not the current release’s performance. These are non-isolated Node timings and **not** mobile FPS, network latency, field metrics, or proof of leak freedom.

## The SIM dealing desk

The optional game ledger starts with exactly **500.00 nonredeemable SIM credits**. It is not a wallet or connection to a real market. Orders only deal with invented coins. A buy specifies a maximum SIM budget **including the fee**, while a sale specifies token units. There are no deposits, withdrawals, transfers, leverage or shorts.

For a reserve-bearing quote the dealing desk uses the personal fictional constant-product pool; the quantity, exact notional and change in the marginal quote follow the same reserve invariant. Whole-cent settlement and 20-basis-point simulated fee remain at the wallet boundary; tiny cent-rounding dust is not additional pool volume. Buy orders are size-limited relative to current simulated depth; in 1.7.1 sells may consume up to the exact owned quantity without a proportional depth cap. They are still settled using the same actual reserves, finite arithmetic and reviewed price limits. Nonpositive net cent settlement is rejected without changing owned inventory. Weighted average basis includes buy fees. Open P&L uses current personal reference mark, excluding hypothetical closing fees; realized P&L includes actual simulated fees. A signed-in server resolves and settles the authoritative account-local reserve projection under the account row lock. Guest orders use the same local serialization mechanism as prior releases.

Sizes are rounded down to six decimals, and the 20 bp simulated fee is rounded up to a whole cent. Legacy 1.1 receipts retain their original price rounding rules; new reserve-backed fill pricing follows the exact pool invariant. A sub-cent net sale is not possible. Quotes and fills use integer settlement arithmetic. A revision and action ID prevent accidental replay, unchanged receipts can be retried, and the most recent 100 fills stay in the local journal. A snapshot lacking a legacy ledger can be initialized once. Invalid stored ledgers are not automatically refilled. Local browser state is not tamper-proof and credits have no transferable value.

Run `npm test -- engine/trading.test.ts` for arithmetic, replay, insufficient balances, slippage limits and history eviction coverage.

Old receipts without reserve snapshots remain valid unchanged. Upgrade 1.2 preserves cash, basis, positions, receipt revision and existing project identities. It does not retroactively place 1.1 orders into a market they did not affect. Positions are re-marked on the updated fictional market. Recent private flow is bounded at 512 fills independent of the last 100 wallet receipts; after that, older fills compact into per-coin factor-only anchors (max 1,000). A compacted aggregate can influence future marks but does not fabricate earlier executions or volume, so exact private historical reconstruction is limited to retained events. Public market snapshots and other accounts never receive this personal flow. The observed DexScreener study is documented separately, and the engine has no network or data-fetching path.

## Crowd revision (1.3)

The archived v1.3 population comprised 36 persistent accounts per token (four accounts in each of nine roles). Version 1.4 doubles this to 72, eight per role. Every account has fixed identity and seeded personality, initial finite SIM cash and token allocation, a weighted cost basis, activity cooldown, risk response and partial-sale behavior. Decisions derive from own previous holdings, available capital, prior price, fictional attention, role and state. Orders are bounded by actual resources and depth, and only successful executions enter the ordered tape. LP inventory and circulating balances have their separate finite simulated treasury. Actual base-world participant snapshots reconstruct their own fills at the requested tick. A window-bounded lazy generator stores compact numeric arrays, not separate object histories for every render.

The foreground activity profile is deliberately increased for gameplay in active cohorts; older or less active projects still have genuine quiet periods and unused capital. Exact rolling 10s counts complement 5m activity. Open Charts uses only past 10s/5m signed count history and known listing lifetime to select an eligible active project, pinning it in the URL. No future-price selection. Compare the reproducible [v1.2→v1.3 benchmark](../docs/research/crowd-comparison.md).

Private player market impact remains a scaled hypothetical reserve branch layered on the baseline crowd. The visible participant inventory/profile reflects the **shared baseline simulation**, not independently re-executed private NPC wallets. The ordinary baseline roster/trade tape has conserved virtual inventory and cash; a player's private market view scales subsequent baseline trades and marks, not the baseline actors' actual decisions. This distinction is explicit in the UI and is not an external financial simulation.

Old v1.2 wallet receipts, basis and quantities are preserved. Their untagged historical impact records are retained for audit/ledger compatibility, but not projected into a different generated reserve path. New model-tagged `crowd-1` player events are applied to this scoped private branch; open positions are marked against the upgraded simulation. Guest wallets migrate once to a versioned key with a tombstone guard, preserving the prior value and rejecting subsequent writes from obsolete game tabs.

## v1.8.1: retained private scenario cap

The schema admits 512 complete recorded scenarios per private save without pruning; old 16-event saves remain exact. Current model cadence, account arithmetic, historical replay and shared cooldown are unchanged.

## v1.8: bounded private fictional stress scenarios

The current crowd-5 model changes synthetic trade opportunities and independent actor decision states. Strength and duration are bounded immutable event metadata (Normal/Strong/Extreme; 30/60/90/180/300 simulated seconds); events are not price targets or player fund transfers. Actors use their own seeded initial budgets, held units, temperament and actual trade history. Every generated execution must debit available fictional cash or owned units and enter the same constant-product reserve tape before prices and candles move. Opposing decisions and abstention remain possible; requested stress corridors are illustrative design targets, not guaranteed final or peak outcomes. The ordinary baseline and the explicitly requested stress exercises are distinct. Explicit crowd-2/3/4 replay modes retain original logic, IDs and data; already persisted crowd-4 deep owned-position liquidation flows retain their original meaning. Real-source metadata is kept outside this module and never feeds pricing, NPC state or wallet changes.
