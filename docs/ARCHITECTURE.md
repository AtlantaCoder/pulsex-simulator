# Architecture and ownership

## 1.9.0 · Versioned virtual launch registry and paper purchases

The new market view opts into the deterministic NPC launch registry; the original crowd-5 market without it remains an explicit replay option. Each `nx` identity encodes the world seed and unique birth slot. Birth, finite simulated lifetime, creator/family membership and funded virtual roster derive from that immutable slot. No list of historical external symbols is imported. Active listings join the canonical market snapshot. Retired listings and creator histories are retrieved in bounded pages without retaining every lifetime tape in the active cache. Older canonical identities and receipt values are not rewritten. The saved replay flag identifies whether the newer registry is present.

A new buy uses an exact cent budget, including the fee. The finite constant-product game pool determines the maximum representable micro-lot quantity that fits the budget, instead of an arbitrary share-of-depth check. Selling still cannot exceed owned units or empty a reserve. Wallet settlement uses integer minor-unit accounting with explicit finite numeric/storage envelopes; no fixed gameplay position counter remains. Exact receipts and position accounting remain in the player's save. There is no connection, export or path to real funds or instruments.


## 1.8.2 · Private scenario ordering

Wave records form an append-only history. Simulation tick is the primary time coordinate; the original persisted order breaks ties between commands in the same simulated second. A newer signal permanently supersedes earlier signals for that coin from its publication tick; it never alters earlier ticks. Separate coins are independent. No gameplay counter or cross-coin cooldown is part of accepting these commands. The archive has a finite byte budget so oversized input can be rejected without silently truncating accepted history. Older version notes below describe their original bounds.


## 1.6 · Crowd-3 and compatibility boundary

The default synthetic market uses the expanded `crowd-3` participant model. There are 336 persistent separately funded participant accounts per live pool. At the canonical 120-pool clock this is 40,320 individual accounts, plus separate active authored pools. The bounded scheduler allocates opportunities across the roster over time; neither the roster count nor receipt of a broadcast implies that every character executes at each tick. The active population indicator derives unique actual NPC IDs from the same authoritative execution tape that drives volume and candles. Actor codes and holder counts use wider numeric storage for the enlarged roster. Per-pool initial reserves and funding are collectively finite; increasing the participant count does not credit the player. Goals and fictional risk preferences affect simulated decisions, not direct prices.

The `crowd-2` replay option preserves the v1.5 tape and previously compatible personal flows. New trades carry the `crowd-3` model identifier. Prior historical receipts, positions, average basis and guest grants persist and are never forged into new-model tape prints. New guest storage keys are migrated under the previous cross-tab lock. Old replay records without an explicit model open the legacy 1.5 option; newer saved frames carry the selected model. The real-world financial and publication boundary remains unchanged.

## 1.5 · Context and fictional attention events

The existing Studio schema gains a bounded optional attention-event collection rather than changing old records. A new accepted `pump` request contains only its target listing and request ID; the server or local guest reducer selects the immutable ID and current simulation tick. The private event becomes a retained in-game dispatch whose identity is derived from that record. Its 90-tick attention window, per-Studio 120-tick cooldown and sixteen-event cap are shared policy. No input supplies proposed price, increase, actor funds or token quantity. Idempotent retries return their original event. Creation changes no wallet or inventory.

New authored coin and news records also receive contextual markers; earlier records lack these markers and keep their original price/tape interpretation. The expanded fourteen-topic taxonomy classifies local plain text into game topics, including political mentions as labels, not real claims. A synthetic NPC can respond to the linked coin, thematic affinity or credibility with ordinary funded behavior, including skepticism and inactivity. Prior to an event's creation tick history is independent of it. No external API, price feed, communication, real asset creation or public audience is added.

## 1.4.2 · Launch announcement and placement

The shared reducer stamps new authored coins with the additive `broadcastLaunch: true` marker; saved coins from prior editions lack that marker. A launch notice uses the existing deterministic `launch:<coin-id>` News identity and derives directly from the immutable creation tick. It is not a second authored post, so it consumes no news quota. The private shared bus exposes delivery to all active NPCs and later entrants without changing previous tapes. NPC actions still obey simulated resource limits, cadence and relevance. `Coin.featuredLaunch` is true only during the first 90 simulation seconds of a marked live listing; the UI adds a clearly distinguished panel outside the normal ranking.

## 1.4.1 · Private NPC broadcast channel

New authored dispatches receive an additive `broadcast: true` marker internally when the shared reducer accepts them. The marker is not a user-selectable HTTP field. A duplicate request returns the same saved dispatch, including an older post without a marker. A private room uses a bounded shared news log with its own seed and current viewer's Studio context. Active roster counts at the dispatch tick determine the displayed delivery receipt; later arrivals can read retained news starting at their listing birth. No copy of each full dispatch is persisted for every actor. No real messaging, remote feed, wallet movement or other-player audience is involved.

News is model input, not a quote. NPCs can take different actions or no action according to their fictional characteristics, inventory and decision cadence. Existing 1.4.0 posts keep targeted historical treatment. Rewinding before a publication cannot expose it or create fills from it. Existing wallet transactions remain on the same ledger basis; the guest wallet/studio storage migration uses the prior cross-tab lock and new versioned keys so a previous-version tab cannot overwrite the migrated state.


## 1.4 · Creator Studio projection

A private Studio document (version 1) contains at most 12 fictional listings and 40 linked dispatches. It is not a public order book or social network. The browser’s guest ledger and Studio use separate versioned keys under a common cross-tab lock. The server persists Studio in the same private player record, locks that row for a mutation, allocates a listing/dispatch ID, and validates the chosen live seed and target. The room clock, public market snapshots and other players’ branches never acquire that content. Changing identity or seed swaps the visible projection.

The Studio does not credit the player's wallet. Each authored listing starts with a virtual pool of 200,000 tokens and 10,000 SIM quote, against 1,000,000 simulated supply; 0.05 SIM is the **initial marginal mark**, not a promised first execution price. A listing is active for one simulated week, then its history remains researchable. Each pool models 72 persistent synthetic participants in nine behavior classes. A dispatch can briefly alter NPC attention/decisions after its publication tick (up to 90 simulated seconds); resulting trades, rather than a post writing a quote, update prices, OHLCV and the tape. News issued at a future tick does not appear when replaying the past. Private content is plain text, never an externally loaded image, token address or actual social-media post.

The wallet format preserves old cash, positions, average basis, realized results and receipt history. The `crowd-2` NPC model reprices open positions; legacy receipts are **not** reclassified as new-tape executions. For the equivalent local and server journeys, see [QA](../QA_REPORT.md). GitHub Pages serves the self-contained guest build only, not the Node/PostgreSQL API.

PulseX is a research game with two trust domains: a public deterministic world and a private record of what a player has studied. Both use a shared time-indexed engine. It does not import any real market or payment information.

```text
 PostgreSQL ── Prisma ── Fastify ── same-origin HTTP ── React terminal
      │                     └── WebSocket seed/tick ───────┘
  world epoch, sessions,                   │
  private player progress          isomorphic market engine
                                    cases, news, history
```

## Source map

| Location | Responsibility |
|---|---|
| `engine/src/types.ts`, `index.ts`, `content.ts` | Domain model, bounded seed/tick generator, scenarios, actors, evidence, candle history and in-world narrative dictionary. No network or database dependency. |
| `server/src/world.ts` | Derives canonical tick from stored epoch and shares deterministic case grading. |
| `server/src/app.ts`, `auth.ts`, `progress.ts` | Same-origin transport, security policies, account and session management, per-player progress and idempotent observations. |
| `server/prisma/` | PostgreSQL schema and committed migrations. |
| `client/src/data.ts` | Zustand store, bounded reconnection, offline/guest state, authoritative account requests. |
| `client/src/design/` | Responsive terminal navigation, market boards, visual identity and deterministic original vector portraits. |
| `client/src/CoinPage.tsx`, `market-chart.tsx` | Research workspace, actor timeline, notes, chart modes, markers and graphic lifecycle cleanup. |
| `client/src/Replay.tsx`, `Learn.tsx`, `NewsPage.tsx`, `Account.tsx` | Isolated replay clock, educational feedback, source trace, progression and profile. |
| `scripts/`, `infra/`, compose files | Secret generation, restricted DB application role, deployment and reproducible checks. |

## Frame and identity

An immutable world seed and PostgreSQL creation timestamp define the active frame. Every client receives a small versioned clock descriptor rather than hundreds of serialized instrument cards. A reconnect starts with a snapshot of the clock. A client with no working API can study a separately labeled local market. Profile writes are never reported as synchronized when the server is unreachable.

Time-indexed seeded functions bind a project to its birth, news cycle, NPC roles and scenario. Stable IDs preserve existing records; one lane's later generation is another token. A deterministic reserve tape of generated swap events yields spot mark, capitalization, liquidity, rolling volume/counts and OHLC without importing real quotes. The local or signed-in player receives a private market branch for their own simulated flow. Time jumps and replay reconstruct the baseline or the explicitly selected personal market state without rewriting anyone else's observations. No runtime external market feed is present. See the engine documentation and QA measurements for details, domain boundaries and historical resolution.

Signed-in account state is checked against the world on the server. Progress payloads accept commands, not arbitrary fields; study, investigative answers, favorites, observer baselines, personal notes and replay frames belong to the authenticated session. Guest storage is deliberately local and editable: it is not a trusted score and is not imported into an account.

## Operational limits

This repository is a deployable single-node service, not an already hosted multi-tenant financial product. Use a TLS reverse proxy and a persistent PostgreSQL volume outside development. In-memory transport limits are per process; scaling horizontally requires an explicit proxy and distributed rate-limit design. No payment custody, blockchain, external account connection, real-time external news, order book or real-money mechanism is implemented. No generated game shape is a trading signal.

## Paper-trading boundary

A deterministic, network-free ledger models market orders only in the fictional world, using a local or authoritative server quote. The ledger’s cash is initialized once at $500 SIM; positions are separate from the observation portfolio. A fill records the simulated price, quantity, fee, cash delta and realized result. Prices reflect the game engine, not a real market. A signed-in player cannot substitute a client-provided price or balance; the static Pages edition is a local solo sandbox, not tamper-proof multi-user scoring.

## Version transition and research

The 1.2 model computes different historical marks than 1.1 using the same stable token identities. Saved seeds/ticks are interpreted by the current model, rather than silently pretending their prior screenshots are identical. Cash, cost basis, receipts, positions, progress and observation records are retained. The complete previous release remains backed up for recovery. See [market observation](research/market-observation.md) for user-approved research and limits.

## Crowd model (1.3)

Persistent fictional NPC inventories and capital budgets now generate the underlying public simulated swap stream, not just role labels attached to already generated orders. Each account has seeded temperament, attention, holdings, basis and recent decisions; inactive agents may wait rather than trade. Swaps settle against the imaginary reserve pair, and participant cash/token ledgers are finite. Reserve states and the ordered fill stream still produce the reference chart, capitalization and volume. The 10-second and 5-minute board statistics are queries over that same tape. Personal user impact remains private.

A price process revision changes the regenerated fictional history. New model-tagged private fills are only projected into the matching market model, while earlier wallet receipts and their original cash/quantity/basis effects remain intact. Guest 1.3 migrates from the older ledger once under the same cross-tab coordination lock, and uses an independent key to prevent obsolete browser tabs from overwriting the migrated account. Close obsolete tabs to use the current game. Never import later edits from the older local wallet.
