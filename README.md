# PulseX · Market Observatory

**[Play PulseX in the browser](https://atlantacoder.github.io/pulsex-simulator/)** · Guest edition hosted on GitHub Pages. Progress stays on this device. The server-backed version with accounts and synchronized progress is included in this repository.

**A fictional swap-driven market game with a $500 SIM paper account and persistent NPC trader crowd.** Follow a fictional headline, compare the projects it inspires, and investigate whether observed activity supports the claim. Save a frame to replay the same sequence later.

[Русский](README_RU.md) · [Architecture](docs/ARCHITECTURE.md) · [API](server/API.md) · [Deployment](docs/DEPLOYMENT.md) · [QA](QA_REPORT.md) · [Security report](SECURITY_REPORT.md)

<picture>
  <source media="(max-width: 640px)" srcset="docs/screenshots/pulse-390x844.png">
  <img alt="PulseX · live fictional market terminal" src="docs/screenshots/pulse-1366x768.png">
</picture>

## Play locally

Install Docker Engine and Docker Compose v2 with a Node.js 22.12+ command available for one-time credential generation. From the repository root:

```sh
node scripts/init-env.mjs
docker compose up --build -d
```

Open **http://localhost:4000**. Compose starts PostgreSQL, runs the committed schema migration and serves both the browser client and WebSocket API on one origin. Create a local progress profile in **Profile**, or explore immediately as a guest. The initial interface is Russian; switch to English in **Settings → Язык**.

Stop with `docker compose down` (the named database volume is retained). Never share `.env`; secrets are generated for each installation. The setup script will not overwrite existing credentials. See the [deployment guide](docs/DEPLOYMENT.md) before exposing it beyond localhost.

## Offline play

For a self-contained guest-only HTML file, use `npm ci && npm run build:offline`, then open `dist-offline/PulseX-Offline.html` in a JavaScript-capable browser. No HTTP, WebSocket, registration or account sync is available or attempted in this edition. The full-stack edition above provides account functionality. File-URL storage policies vary between browsers.

## NPC launch wave and deeper SIM purchases · v1.9.0

New simulated creators launch original fictional tokens continuously, follow shared invented themes and retain their own creator history. The launch registry is generated from the game seed and time, so refreshes do not produce duplicate or renamed assets. Live listings have individually financed virtual NPC rosters; older listings remain available for research. The canonical market population is unchanged. No real token identifier, price feed or wallet is involved.

The rigid per-order buy-depth cap and fixed held-position count are removed. A purchase can use any positive representable budget up to the player's SIM balance, including the fee. The finite virtual AMM determines the resulting exact quantity and slippage, so large buys do not create an infinite supply or guarantee the price. Wallet storage and numeric integrity remain bounded. Legacy guest wallets, one-time bonus and saved Studio content are migrated, and earlier saved frames retain their previous launch model.

## Instant Pump and Dump · v1.8.2

In Studio, select a fictional coin and confirm **Pump** or **Dump** as often as you like. You can switch direction immediately, even in the same simulated second. The newest command replaces the active signal on that coin; other coins keep their own signals. The duration controls the reaction window, not how long you must wait. A command never forces a price or creates funds.

There is no gameplay cooldown or per-save launch quota. History is still retained for receipts and replay. If the private save actually runs out of storage, the next launch is refused with a storage message; existing records are never silently trimmed. Your existing guest progress remains on the same origin and browser. The following sections describe earlier releases.

## Configurable fictional market exercises and public context · v1.8

Studio supports three levels (**Normal, Strong, Extreme**) for both fictional attention (Pump) and confidence-risk (Dump) waves, with configurable 30, 60, 90, 180 or 300 simulated seconds. Confirm a private event for an active fictional listing. The same 336 genuinely funded virtual characters per pool make their own decisions; their modeled attention, experience, risk, goals and emotions affect real SIM swaps rather than setting a price. Higher levels can produce larger or longer moves, but no particular price direction, percentage or return is guaranteed. Both wave directions share one bounded event quota and cooldown, which prevents overlapping private exercises. Event records contain their real publication tick, strength, duration, actual recipients and executed swap counts. The crowd-5 engine preserves explicit crowd-4, crowd-3 and crowd-2 historical replay choices. No real assets, market orders, wallet connections or external actions exist.

The **REAL / PUBLIC SOURCES** tab is a read-only context feed separately labeled from authored fictional news. Each entry has a publisher, actual publication date and link to the original source. On hosted Pages, only the fixed public GitHub JSON feed is fetched; it is refreshed periodically by a restricted workflow that commits the normalized JSON to a separate feed-only branch. If retrieval fails or the published snapshot ages, the UI retains and labels the last dated data. The downloadable self-contained HTML remains no-network and uses the bundled verified December 25, 2026 editorial snapshot. No real headline ever changes SIM price, NPC decisions, token identity or balance. The Studio can fill a draft from six wholly invented cultural-theme suggestions; the player must explicitly create it, and real names or allegations are not presented as market events.

## Full-position SIM sales · v1.7.1

The player can now submit up to 100% of an owned virtual position as a single **Sell** order, without the previous proportional liquidity cap. The actual simulated AMM still determines available proceeds, price impact and fees. A very thin pool may pay far less than the displayed mark multiplied by the number of tokens. A quote that would credit less than one SIM cent after fees is rejected without consuming tokens; no rounding loss closes a position silently. Review the real quote and confirm; a sale cannot exceed held units or invent SIM from an empty pool. Buying limits are unchanged. Existing wallet, bonus, personal projects, news, scenarios and archive history migrate unchanged; the live synthetic market remains crowd-4.

## Private risk scenarios and contextual analysis · v1.7

Studio now has two educational scenario controls: **Pump (attention wave)** and **Dump (confidence-risk wave)**. Choose an active fictional token, confirm a private event, and watch how the funded simulated NPCs react. Both controls share a bounded 90-second simulated event window, a 120-second cooldown and a cap of 16 stored scenario events; the old attention history is preserved without resetting the cap. A scenario changes the information available to characters, never sets a price or creates cash or tokens. The receipt counts real recipients and actual simulated trades. Some characters may buy, some sell, and others wait; a particular outcome is not guaranteed.

The new market version recognizes additional fictional geographic/political references alongside existing themes. NPCs use individual topic expertise, finite resources and modeled evidence/risk rather than assuming a nationality or political name predicts a gain. The interface displays their analysis, confidence and evidence as synthetic in-game reasoning, not real facts, political claims or recommendations. All information stays inside the private simulation. The historical crowd-2 and crowd-3 replay models remain explicitly selectable; wallet cash, units, cost basis, receipts, one-time credit, custom listings and news are retained. The new crowd-4 tape may value open virtual positions differently. No real-world trading or external dissemination is available.

## Expanded population · v1.6

The new default market contains **40,320 independent funded simulated NPC accounts**, 336 in each of 120 canonical active pools, with another group for each active personal listing. Individual characters retain their own synthetic cash, inventory, temperament, goals and actual simulated execution records. A bounded decision scheduler rotates opportunities over time; an available character can hold, decline, or place a funded simulated swap rather than all characters trading simultaneously. Inspect real participant activity and profiles. Fictional adverse events, including rug-pull risk narratives, are presented as safety-learning scenarios, never real-world trading tactics.

The upgraded mark process changes the valuation of open positions. Previous wallet cash, units, cost basis, receipts, one-time credit, custom listings and news are retained. The archive distinguishes previous-model execution history from the new live tape. No real assets, outside signals, financial interfaces or guaranteed gains are involved.

## Attention waves and NPC context · v1.5

The Studio's **Pump (simulation)** action sends a bounded, private attention event about a selected active SIM token. It is not a price setter, a guaranteed gain, a real-world trading tactic or a payment. All active synthetic participants receive the event. Their individual decisions may include buying with existing SIM cash, selling owned tokens, or ignoring it. The reaction window is 90 simulated seconds, with a 120-second cooldown and up to 16 recorded waves per Studio. The interface displays actual delivery and timing.

Fourteen themes classify fictional token and post text. New contextual records may recognize political names, AI, gaming, technology, sports, music and other topics as labels only. The classification is a local fictional-world rule, not factual reporting about people or current markets. No external API or public publication is connected. Existing wallet and historical execution records are preserved.

## Featured launch · v1.4.2

A newly authored coin appears in the clearly labeled Featured launch area above the regular Pulse, Discover and Trending lists for its first 90 simulation seconds. This is placement, not a claim about its genuine popularity or a guaranteed price move. Every active NPC roster in the owner's private simulation receives a launch notice at creation; the engine's actual trade decisions remain independent and funded. A launch grants no tokens, cash, or recurring wallet gift.

## NPC newswire · v1.4.1

New Studio dispatches are delivered immediately to the active NPC trader population throughout your private game, not only to traders of the linked coin. Open News to see the actual recipient and receiving-pool counts, and inspect an individual fictional trader to see what they know. Receipt of news is not a swap. The link still establishes the directly relevant coin, and each simulated trader may react differently, including doing nothing. NPC awareness does not leave your simulation. No external publication, real order or social-media integration exists.

Dispatches saved by v1.4.0 retain their original targeted historical behavior; the upgrade does not fabricate earlier broadcast-related trades. Old guest holdings, receipts and the optional SIM-credit receipt migrate to the current edition without awarding funds again.

## Creator Studio · v1.4

Open **Studio** to design a fictional coin and publish a dispatch to your **own simulation**. Choose a name and ticker, then open its chart. The launch creates a seeded NPC market, not an allocation to your portfolio. To own the coin, place a simulated buy from the normal trade ticket. The starting $500 SIM is not awarded again for creating a coin or updating the game.

News is a role-playing mechanic: choose a project and label the dispatch as a report, rumor, intentional fictional fake or debunk. See the dispatch and its linked chart inside the game. NPC reactions can vary: the game does not promise a favorable move or set a price on publication. Use invented characters and events, not claims about real people. Other players cannot see your Studio. On GitHub Pages this device's browser stores the guest world; a server-backed account has its own separate world. The studio supports up to 12 coins and 40 dispatches per player.

A private Studio bonus link, if supplied separately, is optional: open it in the same browser and confirm the fixed +1,000 SIM credit. Its receipt survives reloads. It is not a trade, a public/account grant or cash, and a standard new wallet still starts with $500 SIM. The guest edition cannot prove who owns a browser; anyone given the link can claim it for their own local wallet.

## Your first simulated order

Open any coin from **Pulse**, enter a SIM budget in the ticket and review the estimated quantity, fee and market impact. Buy to open a position. Use **Sell** to reduce it by token quantity or close it. Open the cash badge or **Portfolio** to inspect cash, open positions, realized/unrealized results and filled orders. The observation list remains separate; saving a coin there never places an order.

Each new paper ledger starts with $500 SIM once, not every time the page loads. Guest books belong to this browser and disappear if site data is cleared. Account and guest books do not merge. No real money can be deposited, transferred, won or withdrawn.

## Your first investigation

1. Open **Pulse**. Look across New Pairs, Final Stretch and Migrated. Compare activity, holder distribution and the warning signals rather than relying on one percentage.
2. Select a project. Switch among ten time intervals, compare candles with volume, and inspect its participants. Open a marked headline to see the in-world source and propagation trail.
3. Add the project to the **observation portfolio**. This records a reference point, not an order. Write a note about the evidence you expect to see next.
4. In **Investigations**, select the explanation supported by the evidence. The first submitted answer counts; the debrief explains the result from a defender’s perspective.
5. In **Market Replay**, choose a featured scenario or enter a seed. Pause, step, change speed or perspective, and save a labeled frame. Replay never changes the live market.

| Area | What it does |
|---|---|
| Discover · Pulse · Trending | Explore the event-driven market by stage, live 10-second and 5-minute transactions, search, filters and movement. |
| Charts | Price and capitalization candles/line, exact simulated swap volume, simulated buy/sell execution tape, news/evidence markers, interactive crosshair and full-screen view. |
| Watchlist · Portfolio | Save projects and compare their development with the point when observation began. |
| News | Fictional authors, source trails, corrections, related projects and community responses. |
| Market Replay | Reproduce an observation from its seed and tick at 0.5×, 1×, 2×, 5× or 10×. |
| Investigations · Achievements | Evidence-based cases, explanations, study milestones and accuracy. |
| Profile · Settings | Guest/account identity, persistent progress, language, reading density and lower-power preferences. |

The default shared world has **120 active projects**. The engine allows up to 1,000 per instance. Seeded participant flows create quiet periods, bursts, organic changes, and fictional severe stress; a causal AMM reserve tape drives the current mark, capitalization, 5-minute buy/sell counts, volume, and candles. All projects, providers of news, events, avatars and balances shown are fictional. There are **no real wallets, real orders, deposits, cash-outs, prizes, external price feeds or exchange integrations**. No real money is involved.

## Market research and limitations

[Calibration comparison](docs/research/calibration-comparison.md) and [empirical aggregate observation](docs/research/market-observation.md) document a 15-minute read-only study of public DexScreener market displays and official API data, selected by the user after Axiom required sign-in. Real pairs are not copied into the game. Sparse and active regimes are informed by observed aggregate distributions; per-swap arrivals, rare stress events, trader behavior and causes are explicitly synthetic assumptions, not measured facts. Saved balances, cost basis, order receipts and researched project IDs remain separate from the new price process. The newly priced open positions may change marked value when upgrading; no cash or positions are reset.

## Develop

```sh
npm ci
npm run db:generate
node scripts/init-env.mjs --dev
docker compose -f docker-compose.yml -f compose.dev.yml up -d db
npm run db:migrate
npm run dev
```

Vite serves **http://localhost:5173**; it proxies `/api` and `/ws` to Fastify on port 4000. Use a disposable PostgreSQL database for tests. Never run a test suite against a real deployment.

```sh
npm run typecheck
npm run lint
PULSE_TEST_DATABASE_URL="$DATABASE_URL" npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

See [QA_REPORT.md](QA_REPORT.md) for the exact runner, browser, prerequisites, evidence and any checks that could not be performed. Production serves built assets with `npm start`; configure `APP_ORIGIN`, `DATABASE_URL` and a TLS reverse proxy for a public installation. An HTTPS proxy must also pass WebSocket upgrades.

## Data boundary

Guest observations live in this browser; clearing site data removes them. Registered profiles store progress in PostgreSQL behind an HttpOnly session cookie. Guest observations do not silently merge into the account. The server independently validates awarded experience; there is no public experience setter, real identity requirement or administrative backdoor. Reproducible client code is not an anti-cheat secret.

## Evidence

- [Simulation model and candle semantics](engine/README.md)
- [Raw, reproducible simulation benchmark](engine/benchmark-results.json)
- [Original and third-party visual assets](docs/ASSETS.md)

## Code and assets

React · TypeScript · Vite · Tailwind CSS · Zustand · Motion · TradingView Lightweight Charts™ · Lucide · Fastify · WebSocket · Prisma · PostgreSQL. [MIT license for original work](LICENSE); bundled libraries and fonts keep their own licenses. TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc. [TradingView](https://www.tradingview.com/). See [third-party notices](docs/THIRD_PARTY.md), [contribution guide](CONTRIBUTING.md) and [security reporting](SECURITY.md).

### Version 1.3: trader population

[Activity benchmark and limitations](docs/research/crowd-comparison.md)

Persistent fictional NPCs make executable decisions using their own SIM resources, inventory, prior positions and heterogeneous tempos. The active population is more visible on the market board while old dormant projects remain intentionally quiet. All new marks, token quantities, volume and candles still derive from actual game executions. The historical portfolio remains intact; an older market model is not silently projected as real executions of the new pool. The game has no live market feeds, payment, custody, transfer or exchange integration.

New randomly seeded Chinese-language meme themes and fictional large-holder demand events have no real-world identity or association. Their moves arise from funded in-game orders rather than labels or guaranteed price changes.
