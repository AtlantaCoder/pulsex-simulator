# PulseX simulation kernel

A pure TypeScript simulation of an invented observation market. It does not import network, wallet, exchange, payment, gambling or cryptography APIs. There is no random price walk and no user trade can affect the world. The mathematical model is a game, not a financial model or a mechanism for predicting real-world prices.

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

All price values use fictional simulation units, time fields use UTC Unix **seconds**, share fields are percentages in 0–100, and no price or evidence is read from the internet. Coin and case identifiers include a seed fingerprint; archived IDs survive rotation. The code clips the seed at 128 characters, at 1–1,000 active coins, and at whole ticks 0–2,147,483,647. Server APIs impose their own tighter limits. For exact reproducibility keep seed, count, scenario, engine revision and tick. Decimal prices are quantized to eight places; non-price metrics are rounded for presentation.

## How a market develops

- Each seeded story cohort has a publication time. Related NPC developers create up to three projects after staggered delays. A report can initially have **no** associated coins. A shared story carries an author, propagation timeline, partial reply sample, reach and credibility; some are later corrected. These updates are fictional synthetic data, not social posts by real users.
- A project population has fixed-size active lanes. Finite, differently paced lifecycles release their spots to new projects. Prior generations remain reconstructible by ID, even after they leave the live board. Names and avatar seeds are procedural; some deliberately similar projects represent case evidence.
- Attention, community dynamics, constrained virtual liquidity, holder concentration, lifecycle, global sentiment and seeded NPC-type weights influence a bounded price curve. A scenario changes the course (growth, viral, fade, panic, recovery, sideways, abandoned, fraud exposed or comeback). An evidence event can change concentration, reported activity, fictional liquidity, the participation mix and the later price path. Some projects show normal variation **without** an investigation.
- Nine archetypes use distinct roles and action descriptions. Early activity includes a fictional launch-time sniper. Synthetic-engagement clusters repeat reactions; after a disappearance case, developer updates cease. The detail ledger retains the latest 32 cadence events plus the first appearance. Percentages for the nine displayed participants total the modeled top-holder concentration, rather than pretending they represent every holder.
- Market time is derived from the canonical clock, not the number of opened tabs or player clicks. A closed-form trajectory and scheduled event stream allow jumps without looping over every skipped second. Seed mixing is non-cryptographic identity/color generation and never used for server authentication.
- Nine investigation patterns cover disappearing reserves, developer silence, artificial popularity, a false community, unverified headlines, clones, concentration, inconsistent counters and engagement disappearance. Case evidence fixes the timeline at resolution. One plausible answer corresponds to the specific confirmed observation; other warning signs may warrant investigation but are not evidence of this particular finding. Scoring is a teaching device. With a public deterministic engine this is **not** anti-cheat for a competitive or monetary reward system; the server does not trust a submitted score.

## Candle semantics and memory

A candle is aligned to the requested UTC frame: opening carry, maximum/minimum of the canonical activity tape, latest observed close, and **additive** simulated volume. Lower frames aggregate back to their enclosing frame, including volume. A partially observed last candle is distinct from a sealed historical candle; scrubbing backward never shows future data. Sparse observations are carried forward with zero new activity, not interpolated into fake movements. Ancient archive data is sampled hourly, then per minute, every 15 seconds and finally per second approaching the observation epoch. During live play the longest-lived projects switch to a predefined slower tape after their first hour. Young coins therefore have fewer daily candles, intentionally.

Coin detail and saved-frame replays regenerate as needed. Only capped recent specs, sealed candles, the latest snapshot and per-spec small caches are retained. The public snapshot caps the news board at 180 and resolved cases at 150; direct archive lookup remains available outside these windows. Clock transport can send seed, count and tick, not all 1,000 market objects.

## Reproduce checks

- `npm test -- engine/engine.test.ts`
- `node --expose-gc --import tsx engine/benchmark.mjs`

See [benchmark-results.json](benchmark-results.json) for the measured environment, 120/1,000-coin p50/p95/maximum, a sampled week of virtual time, and six post-GC memory observations. These are non-isolated Node timings and **not** mobile FPS, network latency, field metrics, or proof of leak freedom.

## The SIM dealing desk

The optional game ledger starts with exactly **500.00 nonredeemable SIM credits**. It is not a wallet or connection to a real market. Orders only deal with invented coins. A buy specifies a maximum SIM budget **including the fee**, while a sale specifies token units. There are no deposits, withdrawals, transfers, leverage or shorts.

For each authoritative live snapshot, the model widens its half-spread in a quiet market (4–16 basis points), then adds size-dependent impact relative to simulated liquidity (aggregate cap 500 basis points). One request may not exceed 25% of current simulated depth. This models execution friction, not a central order book: player fills do not rewrite the common NPC price path. The historical portfolio is costed using weighted average basis, including buy fees. Open P&L uses the current reference mark, excluding hypothetical closing fees; realized P&L includes actual simulated fees.

Prices are rounded to 8 decimals, sizes down to 6 decimals, fee up at 20 bp to a whole cent. A sub-cent net sale is not possible. Quotes and fills use integer settlement arithmetic. A revision and action ID prevent accidental replay, unchanged receipts can be retried, and the most recent 100 fills stay in the local journal. A snapshot lacking a legacy ledger can be initialized once. Invalid stored ledgers are not automatically refilled. Local browser state is not tamper-proof and credits have no transferable value.

Run `npm test -- engine/trading.test.ts` for arithmetic, replay, insufficient balances, slippage limits and history eviction coverage.
