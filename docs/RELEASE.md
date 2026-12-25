# PulseX v1 · Release notes

## Version 1.9.0 · New virtual creator launches and SIM buys

A deterministic NPC creator launch registry adds independent virtual listings and simulated trading rosters. Earlier canonical markets remain available. Purchase settlement no longer uses the old proportional liquidity cap or position-count gameplay limit; the actual finite virtual AMM and player balance determine the executed quantity, fee and slippage.


## Version 1.8.2 · No Pump/Dump cooldown or event-count quota

Both controls are immediately repeatable on eligible fictional listings. Whichever command was accepted last on a listing supplies its active signal. Events on different listings are independent. Same-tick ordering is deterministic for replay; the underlying simulated trades, not the command button, determine the price. Historical events are retained, subject to finite save storage.


## Version 1.6 · Expanded population

PulseX now gives 120 canonical pools 336 distinct funded NPCs each (40,320 base accounts). The market header counts actual roster population separately from unique NPCs that executed a swap in the shown time windows. Inspect goals, risk and recent actual behavior, with educational fictional adverse-event explanations. Participants may buy with finite SIM balances, sell existing units, or wait. Numbers are from the game's deterministic execution history, not a claim about a real market. Legacy paper receipts, one-time credit, saved Studio and archive views are retained; new live positions are marked using crowd-3, and crowd-2 remains available in Replay. No external market integration or real settlement.

## Version 1.5 · Contextual NPCs and private simulated attention

In Studio choose an active fictional project to trigger a bounded attention wave, shown as “Pump (simulation)”. This is a private game scenario with actual NPC delivery evidence, not guaranteed gain, a cash award or a real-world trading tactic. Repeated triggers are limited in simulation time and count; participants may buy, sell or ignore according to the engine. Fourteen theme labels and local text classification help NPCs interpret newly authored game-only headlines and coins by relevance and credibility. Names of real people in text are only recognized as category hints, not verified claims. The prior guest wallet, SIM grant, private Studio and historical execution records are maintained.

## Version 1.4.2 · Featured private launches

New personal SIM coins get a separate featured placement for the first 90 simulated seconds in Pulse, Discover and Trending. The pin is a launch announcement, not a manipulated market-cap/volume sort result. It links to the real simulated coin and trading chart and then expires automatically. The launch's own news receipt counts the active NPC rosters at the creation tick; the shared private news history makes retained notices available to future entrants. Normal bounded NPC decisions drive all prices. No inventory or funds are granted to the author; there is no real mint, publication, order or external financial integration. Previously authored listings and their old prices/receipts are preserved, with separate versioned guest storage protecting migrated state from old tabs.

## Version 1.4.1 · Private NPC newswire

A new Studio post is immediately available to every currently active simulated trader in your own world. The delivery card reports the number of real modeled NPC recipients and active pools at the exact creation tick. An NPC profile has a personal inbox assembled from the same private event history; it is not an external account. For later entrants, awareness begins on their entry tick. Reading a post does not force any order; relevant participants may react in their normal modeled trading decisions.

This additive release leaves old posts and trade receipts intact. Reload older tabs before resuming the game. Existing guest bonus receipts remain valid and do not award the credit a second time. No external publication, other-player sharing, real trades, or financial integrations have been added. See [QA](../QA_REPORT.md) and [security review](../SECURITY_REPORT.md) for measured evidence and limitations.

## Version 1.4 · Creator Studio

**Open:** [Studio](https://atlantacoder.github.io/pulsex-simulator/#studio), [news](https://atlantacoder.github.io/pulsex-simulator/#news), [portfolio](https://atlantacoder.github.io/pulsex-simulator/#portfolio). On Pages, all are private local guest routes. Download/open the same `pages/index.html` file for a single-file edition, or use the Docker/Node installation for authenticated private server accounts.

1. In Studio enter a fictional name, a unique ticker, a short description and a theme. Open the new chart and use the paper order ticket; creating a listing alone grants neither cash nor inventory.
2. In Studio's news form choose any active project, pick the dispatch type, and write its headline and copy. A rumor, intentional fictional fake and debunk remain identified as such. Follow the headline into News or the chart. NPCs respond for a bounded interval and may buy, sell or stay out; price changes come only from modelled swaps.
3. Click the NPC roster to inspect individual traders; each listing has 72 NPCs across nine roles. Your own guest creations persist in this browser. Downloading an HTML file to a different origin, changing browsers or clearing site data does not move a guest wallet.

**Migration:** old guest books and account records retain prior cash, units, basis and receipts. The new path uses the updated model when re-marking positions. Close or refresh tabs running an older edition before continuing play. The separate optional +1,000 SIM gift is a one-time addition to the current local wallet, not a balance reset, financial transfer or server administrator permission.

**Evidence:** [release QA and limits](../QA_REPORT.md), [independent defensive review](../SECURITY_REPORT.md), [engine measurements](../engine/studio-benchmark-results.json). The rest of this document archives earlier releases.

## What you can do

Compare a generated headline with the assets that appeared after it. Inspect the developer's share, concentrated ownership and automated NPC activity; jump from a chart mark to the story; save the project with a personal hypothesis. Mark the evidence in an investigation, review the explanation and reopen a saved frame at a slower speed. The live world advances when you change screens and does not change just because you click a button. These are comparison and observation mechanics, not virtual orders or bets.

All 12 requested routes are implemented: Discover, Pulse, Trending, Charts, Watchlist, Portfolio, News, Market Replay, Investigations, Achievements, Profile and Settings. Market, replay and scoring run from shared TypeScript code rather than a static dataset. A room uses a versioned seed/tick descriptor over WebSocket; PostgreSQL persists account data and the world epoch. Navigation works by URL fragment without separate server page routes. Optional guest mode is local, with no silent import of editable guest XP into a server account.

**Boundaries:** member profiles and live WebSockets require the full server with PostgreSQL. There are deliberately no real assets, exchange quotes, wallets, orders, financial transfers, paid mechanics, external APIs or prizes. Large moves, including fictional fraud events, are explained from the observer's perspective. No managed public game server is implied by distributing these sources.

## Concrete corrections during integration

- Archived projects no longer silently open a different currently active coin when reached from saved observations, news or investigations.
- Account mutations bind to the identity the browser expected, in addition to the session credential. A stale tab cannot turn its earlier intent into another newly signed-in account's change. Corrections and regression evidence: [security report](../SECURITY_REPORT.md).
- Patched the static-file middleware and pinned fixed transitive configuration libraries; regenerated the Prisma client and repeated actual database and HTTP tests.
- Uses external same-origin font files in the server build. Small subsets were previously inlined by Vite and rejected by the strict font policy. No broader CSP exception was added.
- The volume histogram has its own pane and axis. A clearly labeled logarithmic price axis keeps a large drop from producing misleading negative axis labels under a positive price series. Fullscreen has keyboard exit and an in-page fallback.
- Account/test isolation: integration suites require a deliberately selected disposable database, not an arbitrary production environment variable.
- Public hashed assets have a separate, bounded request budget and immutable caching. Reloading multiple tabs no longer spends the lower account/API request budget on fonts and chunks.
- API privacy, origin checks and non-cacheable responses are now selected using the matched route as well as defensive handling of unknown endpoints; alternate normalized URLs get the same protections.
- The selected investigation remains pinned while the user is answering; a changing live index cannot silently swap the case.
- Server startup uses the Node loader directly rather than requiring an unnecessary interprocess socket from the development CLI.

## Reproduce the evidence

Read [QA_REPORT.md](../QA_REPORT.md) for actual builds, browser test results, viewport matrix and remaining gaps. See [SECURITY_REPORT.md](../SECURITY_REPORT.md) for evidence per control, not a blanket claim of security. [Engine benchmark](../engine/benchmark-results.json) includes raw timing and memory readings, CPU/runtime and simulation span. An emulator viewport is not a physical-phone measurement.

**Architecture:** [system boundaries](ARCHITECTURE.md), [simulation internals](../engine/README.md), [API](../server/API.md), [assets](ASSETS.md). **Run:** [local installation](../README.md#play-locally), [Docker and HTTPS](DEPLOYMENT.md), [Russian instructions](../README_RU.md).

## Roles

The principal implementation agent and the specialized architecture, frontend, backend, simulation, UI/UX, QA, defensive security and DevOps work used the explicitly requested GPT-6.2 Astra model with the Ultra reasoning setting. The principal architect integrated the client, charts, package graph, offline build and runbook. Frontend delivered user journeys, account sync and state; UI/UX delivered the original visual system and adaptive board; backend implemented protected state and transport; simulation implemented replay, actors and event history; independent QA exercised the actual browser and database; security reviewed configuration and added regressions; DevOps built the release/CI/Compose paths and checked deployment prerequisites.

## Verified release gates

Clean npm install, Prisma generation/migrations, strict TypeScript, lint, production build, unit/component/integration suite (59/59), browser end-to-end (17/17) and source/security checks passed. The source archive was rebuilt in a fresh dependency tree. Fifteen viewport screenshots are included. Docker configuration was verified, but a daemon for building/running the image and a public GitHub repository/CI run were not available during this verification. The source ZIP is the fallback; no repository URL or live service is implied.
