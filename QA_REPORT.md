# PulseX · independent verification

## 1.4.2 · Featured private launches

Exact guest candidate: 1,349,818 bytes, SHA-256 `85dd1b321c74ba3c6bc8d5d50ff3a9c6f1856c668d1e3b6d9e558ca0ae96c0c0`, build script and CSP hash verified. Existing private launch News identity is used; no duplicate authored post consumes the 40-post budget. The pin lasts 90 simulated seconds, separate from the honest real game ranking. Old authored listings do not become retroactively pinned.

- Independent deterministic engine run: **8,712/8,712 active NPCs** received the launch at the creation tick (120 canonical + 1 authored pool, 72 participants each); 72 later entrants checked. No prelaunch history changed, no direct price overwrite at creation. Across 14 sampled pools, 12 execution histories diverged from control, with 1,070 tagged actual NPC swaps (550 buys / 520 sells) and 1,260 candles checked. [Measurements](docs/qa/launch-engine.json).
- Focused engine 6/6 assertions passed after the exact 90-second exclusive expiry boundary; related broadcast/legacy 11/11 regressions passed. Actual v1.4.1 old state and previous fill/candle hashes remain valid. Independent defensive audit verified scope, unchanged prior ledger, no extra grant and no extra post quota; no new known Critical/High findings in reviewed delta. Client focused launch/pin/expiry and exact prior wallet/studio migration tests: 2/2 passed.
- Exact shipped artifact mobile (Chromium 158, 390×844): new personal coin persisted, 121 pools and 8,712 NPC received, visible pinned region on all three routes; an unrelated NPC inbox displayed the launch and kept it after reload. Zero external requests or console errors. Desktop (1366×768), actual prior 1.4.1 HTML on same origin then new exact build: exact $824.78 SIM wallet, two previous trade receipts and grant persisted; old listing did not receive a new pin; new launch reached 8,784 NPC, 122 pools. [Mobile](docs/qa/launch-browser-mobile.json), [upgrade](docs/qa/launch-browser-upgrade.json).
- PostgreSQL 16.2 dedicated launch/studio/broadcast suite **10/10** passed. An old test assumed a single selected unrelated price must change by a fixed tick. With the new launch context, that is not guaranteed. Regression now checks actual tagged trades and altered aggregate execution histories while asserting same-tick/historical values and account scope. No production modification was needed to resolve this assertion.
- Static no-network build, prior dependency lock, actual authorized PostgreSQL checks and browser smoke govern this patch. Results are targeted to the launch update; not a new complete cross-device or physical-phone test matrix.


## 1.4.1 · Private global NPC news delivery

The new dispatch path is a simulation-only, per-player newswire. All active NPCs receive new posts at the publication tick; future entrants see the retained dispatch at their listing birth. No receipt is counted for an archived trader that had already left at publication. Receipt does not imply a purchase, sale, or belief in the news. Old targeted posts keep their historical market effect and are available as archive content, without fabricated historical global deliveries.

- Independent engine evidence: one fake dispatch in a seeded world containing 120 canonical and two custom active listings reached **8,784 of 8,784 actual NPCs** instantly (122 × 72). Checked no early exposure, later-entry awareness, and immutable old target-only history. Fifteen unrelated and one related stable pools were sampled; 12 displayed changed post-publication histories vs the control. 1,036 tagged NPC fills (575 buys / 461 sells), 1,440 OHLC bars checked. These are actual simulated model executions, not a claim that every person reacts. Publication receipt computation in this sampled engine took 0.10 ms; warm combined snapshot ticks p50/p95 100/382 ms under concurrent shared-host load. Not a real phone measurement, not an FPS guarantee. [Measured engine evidence](docs/qa/broadcast-engine.json).
- Focused engine suite **17/17**, including same-tick receipts, seed/branch separation, warm checkpoint vs clean seeded replay, prior version's actual fill/candle hashes, previous wallet/grant lineage, and funded unrelated market reactions.
- Exact shipped v1.4.1 mobile Chromium (390×844) — fresh guest: 120 pools, all 8,640 recipients, unrelated NPC inbox visible, persisted reload, zero reported console errors/off-origin requests. Old-bonus migration scenario preserved wallet cash and two prior receipts, with exact 8,784 delivery count after 2 custom listings. Its longer chart traversal initially hit a 5s test assertion timeout during severe host contention; the focused fresh route and independent engine checks passed. [Mobile smoke](docs/qa/broadcast-browser-mobile.json) · [Initial migration evidence](docs/qa/broadcast-browser-initial.json). Backend targeted PG 8/8, 3/3 independent transport/DB checks; focused client assertions 2/2. Strict TypeScript passed after a fixture-only narrowing correction.
- Clean pinned dependency installation and Prisma generation; npm audit reported zero known advisories. Static source and production-byte pattern/credential checks passed. Earlier browser matrix and release reports below describe v1.4.0, not this new feature.


## 1.4 · Private Studio and expanded trader population

**Static guest artifact:** `pages/index.html`, 1,333,209 bytes, SHA-256 `029274804a036777ade750c4095562f3a8df0bf871b8b69e4a51465d76c1c180`. Independently rebuilt with a single executable script whose exact bytes match its CSP hash. The static release cannot make external connections. The host serves this artifact, not the Node/PostgreSQL server.

| Check | Result and scope |
|---|---|
| Integrated regression | **180/180** Vitest assertions, **37** test files, zero failed/skipped. Dedicated PostgreSQL 16.2 instance, 193.57 s. An initial run during development picked up an incomplete export and an overloaded deep-seek timed out; the completed freeze was retested. [Integrated evidence](docs/qa/studio-integrated.json). |
| Browser matrix | All 13 routes at 360×800, 390×844, 412×915, 768×1024, 1366×768, 1920×1080 and 2560×1440 (91 route/viewport pairs). A legacy test compared a localized alias with the canonical heading and reselected a moving card; the corrected test pins the selected listing and checks both labels, and passed independently. |
| Guest upgrade, custom token and news | On exact release bytes, Chromium 158 (390×844 mobile emulation and 1366×768 desktop) migrated a genuine v1.3 guest purchase from $490 SIM, bought an authored listing for $5, partially sold it, authored all four dispatch types, reopened after reload and preserved receipts. Old-tab writes and duplicate tickers were rejected or isolated. No added network requests or console errors. [Browser evidence](docs/qa/studio-browser.json). |
| Full-server E2E | **20 distinct Chromium journeys with passing evidence**: 17 general journeys passed in the full sweep; the corrected watchlist assertion passed on rerun; both PostgreSQL-backed Studio/bonus negative journeys passed. Not 20 passes in one uninterrupted run. [Full-stack browser evidence](docs/qa/studio-fullstack-browser.json). |
| More NPCs | Same seed, 120 matching canonical listings and same 31 simulated seconds: 5,111 NPC swaps in v1.3 vs 7,145 in v1.4 (+39.8% in **this sample**, not a universal multiplier); 36→72 funded actors per pool, median distinct actors that executed a trade per listing 13→18. [Comparison](docs/qa/studio-crowd-comparison.json). |
| Reproducible private news | Sampled 19,160 coin snapshots and checked 5,040 NPC-account observations over two virtual hours at normal and stress capacity. Pre-publication history and unrelated listings stayed unchanged. Report, rumor, fake and debunk all produced marked NPC executions; quotes were not independently rewritten. [Soak](docs/qa/studio-engine.json). |
| Wallet grant | A separately supplied optional link adds 1,000 SIM **once per local guest wallet**. Two same-origin tabs plus reload retained the original position and receipt: 493→1,493 SIM; repeat did not duplicate the credit. Nonmatching link did not claim. The reproducible [browser fixture](docs/qa/studio-bonus.json) uses its own synthetic input and the untouched artifact rejects that input. Real bearer credentials are not distributed in this release. |
| Authorization | Disposable PostgreSQL 16.2 plus Chromium: independent guest, two different account studios, private custom buys and actor switches; signed-in player cannot claim local gift. Full server sweep 58/58; independent targeted defensive review 23/23, **overlapping the integrated suite**, not additional unique assertions. [Security review](SECURITY_REPORT.md). |
| Build and release | Clean lockfile install, Prisma generation/migrations, strict TypeScript, ESLint, split production build and standalone build. No new runtime dependencies. npm audit reported zero advisories at test time. |

**Performance is not a physical-device guarantee.** On the test machine, 90 consecutive one-second ticks including the current chart and all 12 custom listings took median/p95 5.90/64.80 ms with the default 120 base coins, 37.54/159.28 ms with 1,000. Cold-start snapshots were 1.07 and 5.10 seconds respectively. Large deep seeks at maximum capacity can take seconds; not a 60 FPS claim. [Performance](docs/qa/studio-live-performance.json). No real-money integration, multiuser public news publication, live server deployment, new physical iOS/Android run, Docker daemon run, field performance or WebKit/Firefox run is claimed for this release.

[Studio / mobile](docs/screenshots/studio-390.png) · [Studio / desktop](docs/screenshots/studio-1366.png) · [authored dispatch / mobile](docs/screenshots/studio-news-390.png) · [authored dispatch / desktop](docs/screenshots/studio-news-1366.png). Original required workflows and prior release reports follow as historical evidence.

**Archived release v1.1:** 84/84 Vitest checks on real PostgreSQL 16.2; 18/18 Playwright production journeys across seven viewport sizes. The exact static edition also passed two separate upgrade-and-trade journeys and a concurrent two-tab spend test. [Trading evidence](docs/qa/trading-pages.json) · [integration summary](docs/qa/trading-integration.json) · [desktop ticket](docs/screenshots/trade-ticket-1366.png) · [mobile portfolio](docs/screenshots/trade-portfolio-390.png). Earlier first-edition evidence is retained below; its observation-only limits describe version 1.0, not this release.

**Scope:** educational, fictional browser market. The production client was built with Vite and served by the actual Fastify application against a freshly migrated PostgreSQL 16.2 database. The browser received real WebSocket updates; no network, authentication, or data mocks were used on normal journeys. Offline/drop tests intentionally intercept one API or transport. No external market or payment services were used.

## Reproduce

1. Install Node 24, PostgreSQL and the project dependencies; generate the Prisma client and apply migrations as in the README.
2. Build the client, start the actual server on the configured origin, then run `npx playwright install chromium` and `PLAYWRIGHT_BASE_URL=http://localhost:4000 npm run test:e2e`. A separately installed Chromium can be selected with `CHROMIUM_PATH`. The QA run used headless Chromium 158.0.8127.0 (the standard browser download was unavailable in the test environment).
3. For unit/component/integration tests: `PULSE_TEST_DATABASE_URL=... npm test` with a disposable DB, never production data. `scripts/with-test-postgres.sh` can set up a temporary database.
4. For the independent stress test: `node --expose-gc --import tsx tests/e2e/engine-soak.mts`; output: [168 hourly snapshots](docs/qa/week-soak.json). See also the [engine's separate benchmark](engine/benchmark-results.json).

## Browser checklist

| Area | Evidence and scope |
|---|---|
| Routes and responsive layout | 12 distinct live routes at 360×800, 390×844, 412×915, 768×1024, 1366×768, 1920×1080 and 2560×1440 (84 page/viewport combinations). Heading appeared, content mounted, document width did not exceed the viewport, and numeric labels had no NaN/Infinity. Separate real button-based navigation and mobile drawer/dock checks. |
| Visual review | [15 genuine viewport PNGs](docs/screenshots): Pulse at all seven sizes, plus chart, investigation, replay and news at 390 and 1366. Key text, chart and navigation visually inspected; no full-document horizontal scroll. This samples representative states, not every possible overlay or zoom setting. |
| Forms and controls | Typed guest notes, created a real disposable account, signed out and back in, reloaded saved account/guest progress, submitted an investigation, observed an XP debrief and history, completed tutorial, changed language/layout/low-power, saved/deleted a replay. No real money operations exist. |
| Live Pulse | Search by name/ticker; combined stage/capitalization filters, reset and sort; hover freeze; watchlist and observation portfolio. A live badge corresponds to a real WebSocket frame. Lists render a bounded visible portion. |
| Chart and activity | Nine timeframe buttons, candlestick/line/volume/markers, fullscreen entry/exit, seven detail tabs, visible canvas, chart → related news and back to the same project context. Closed trades, trading forms or external wallet APIs are intentionally absent. |
| Replay and progress | A chosen seed regenerated the same quote at the same tick; speed selector, play/pause, forward, scrub, perspective, named save/restore/delete, readback after reload. Server integration suite also checks idempotent writes and isolated users. |
| Loss of connectivity | An injected API transport failure exposed a labeled local market. A real WebSocket was disconnected and the same open document established a second connection; no server or database restart. A complete cold start without previously cached app assets needs a connection; this is not a PWA. |
| Runtime errors and loading | Browser tests collect page errors, unhandled Promise rejections and console errors. Expected network errors are excluded only for intentional network disruption. Assertions require mounted headings, chart canvases and interactive results, not just HTTP 200. |
| Engine invariants | Independent soak inspected 168,000 rows (1,000 coins × 168 hourly snapshots), nonnegative integer holders, finite quotes/volume/liquidity/sparks/risk, unique IDs, every news target resolvable, no duplicate detail event IDs. All passed. Exact timeframe OHLCV aggregation and event ordering also covered by engine tests. |
| Production | Tested immutable production assets, Fastify API, PostgreSQL, actual Chromium, and real session restoration. Docker image execution is **NOT TESTED locally** if no Docker daemon; see deployment documentation for compose-config evidence and CI. |

## Issues found and resolved

- Vite inlined small WOFF2 assets; the strict `font-src 'self'` directive correctly rejected them. The production build now emits local font files instead. The CSP was not weakened.
- The advertised command-palette shortcut disappeared during integration. The app now installs one Ctrl/Cmd+K listener and uses a native dialog for Escape and focus restoration.
- During concurrent development, regenerating hashed assets while a test was navigating retired old chunk files. The release regression serves an immutable copy of the complete build, as a deployment should. Do not mix assets from different revisions in place.
- An early QA selector read the portfolio column header rather than its data cell; it was scoped to the row. The filter test crosses the actual board boundary to test a real mouse-entry event. The news journey selects a mature dispatch; a newly generated story can legitimately have no NPC replies yet.

## Limits

Rendered desktop/mobile **viewports**, not physical iOS/Android devices, were tested. WebKit, Firefox, assistive-technology certification, real cellular-network conditions, multi-day wall-clock endurance and unlimited concurrency are **NOT TESTED**. An accelerated week validates simulation invariants, not seven days of server uptime or a proof of absence of memory leaks. The private test system runs other jobs; CPU/frame timings are measurements, not guaranteed frame rate or real-user Core Web Vitals. Functional testing exercises key control types and workflows, not exhaustive permutations of every control, generated seed and screen size.

## Requested bug checklist (one line per requirement)

“PASS” means the stated case and scope passed; it is not an unlimited guarantee. Functional buttons are sampled by control type and workflow.

| # | Requirement | Status | Evidence / boundary |
|---|---|---|---|
| 1 | Every button works | NOT TESTED exhaustively | All 12 sidebar destinations and representative control types were exercised; every possible generated card, option and state combination was not enumerated. |
| 2 | All pages open | PASS | 12 routes × 7 sizes. |
| 3 | No console errors | FIXED | Emitted WOFF2 assets instead of CSP-blocked inline fonts. Normal final flow checks console errors; expected transport errors only in injected loss tests. |
| 4 | No unhandled Promises | PASS | No browser page-error/rejection in exercised normal journeys. |
| 5 | No endless loading | PASS | All page assertions waited for real content; offline mode also rendered a working local board. |
| 6 | Holders never negative | PASS | 168,000 independently inspected rows, minimum 14. |
| 7 | No NaN or Infinity | PASS | Engine numeric data plus rendered route text. |
| 8 | Charts update | PASS | Real graph renders, timeframe/mode switching, live/replay ticks and server clock recovery. |
| 9 | Candles form correctly | PASS | Engine aggregation tests verify OHLC bounds, buckets, volume and equivalence across periods. |
| 10 | News is linked to correct coins | PASS | Engine relationship tests, mature dispatch → related chart → project news. |
| 11 | Event history retained | PASS | Seed/tick reconstruct historical events; saved replay restores after reload. Deterministic reconstruction, not one DB row per public tick. |
| 12 | Progress survives reload | PASS | Authenticated PostgreSQL note, guest note, settings, saved frame. |
| 13 | WebSocket reconnects | PASS | Deliberate disconnect on a real WebSocket followed by new connection in the same document. |
| 14 | No duplicate events | PASS | Unique project/event IDs across sampled history; server idempotency tests for repeated progress mutations. |
| 15 | Filters combine | PASS | Search, stage and minimum cap form one predicate; reset restores results. |
| 16 | Search works | FIXED | Local filter and global project search; missing advertised Ctrl/Cmd+K handler restored. |
| 17 | Mobile usable | PASS (emulated widths) | Small-screen stage tabs and drawer with an actual section transition; 360, 390, 412 widths visually reviewed. |
| 18 | No horizontal page overflow | PASS | Measured scrollWidth vs innerWidth for all 84 route/size combinations. |
| 19 | No overlapping elements | PASS (sampled) | Visual inspection of seven Pulse captures and eight chart/news/case/replay captures, plus [designer review](docs/qa/design-review.json). No unintended overlap seen in these captures, not a proof for every state. |
| 20 | Language switch | PASS | RU → EN changes visible content and HTML language and survives reload. Fictional proper names remain unchanged. |
| 21 | Low-power mode | PASS | Enabled through Settings; checked stored and reapplied settings after reload. |
| 22 | Registration | PASS | Real form + API + disposable PostgreSQL account. |
| 23 | Sign-out | PASS | Authenticated note unavailable after sign-out and restored after reauthentication. |
| 24 | Network loss | PASS | Explicit offline guest state and real transport reconnection, with listed cold-start limitation. |
| 25 | Long simulation | PASS (accelerated) | 168 simulated hours at 1,000 projects, 168,000 rows checked. Multi-day wall-clock endurance NOT TESTED. |
| 26 | Seed reproducibility | PASS | Independent replay changes seed, reselects same scenario/tick and matches quote; engine tests exercise deterministic state. |
| 27 | Production starts | PASS | Actual Node+Fastify serves Vite production client and /healthz hits PostgreSQL. Local Docker image build/run NOT TESTED. |

## Release measurements

**17/17 independent Playwright scenarios passed**, 0 failed, 0 skipped, 0 flaky, no retries. This includes the 84 route/size combinations inside seven of those scenarios; they are not 84 additional tests. [Machine-readable results and measured timings](docs/qa/independent-browser.json). Pre-release testing in two parallel browser workers initially made five journeys fail when static files and HTML consumed the same small per-IP quota as the dynamic API. The server now applies a separate bounded static-path rate limit while keeping protection on session, progress and live endpoints. The same two-worker run passed after the fix.

- 1366×768 desktop Chromium, 120 simulated coins: 24 Pulse cards mounted in the DOM. Navigation timing: DOMContentLoaded 85 ms, load 85 ms. Test start through first visible live card: 724 ms (includes Playwright polling, real HTTP and WebSocket startup).
- During a 90-frame sample in a headless, shared environment: median interval **16.7 ms**, p95 **50 ms**, longest **150 ms**. Not steady guaranteed 60 FPS, not a physical-phone measurement.
- Independent 1,000-coin accelerated weekly validation: 10.25 s for 168,000 inspected rows, snapshot p50 32.02 ms, p95 61.52 ms, maximum 236.53 ms; retained heap difference +518,784 bytes after explicit GC. The two heap reads do not prove absence of leaks. The engine's separate 80-sample benchmark has a different workload; see linked raw data.

### Principal release integration

The final integrated rerun passed **59/59 Vitest checks** with a disposable PostgreSQL instance; evidence is in [integration-lead.json](docs/qa/integration-lead.json). A post-hardening three-journey browser subset also passed with a real server/database (overlaps the independent 17 scenarios; do not sum them).

## Virtual trading update (v1.1) — independent browser verification

The Pages edition was built from source, served by a static HTTP server at the project subpath, and driven in Chromium 158.0.8127.0 at **390×844** and **1366×768**. The first page in each scenario was the previously released v1 HTML. A watchlist entry, observation portfolio entry and note created in v1 remained available after the same origin served the v1.1 build. The market was not mocked.

- **PASS:** New guest sees $500 SIM. A $100 buy preview did not mutate cash; confirmation produced a receipt and $400 cash. Values, fees and adverse-direction fill prices were checked against the ledger. Zero, negative and unaffordable inputs could not execute.
- **PASS:** Sell 50%, then all remaining tokens; 3 fills total, 0 remaining positions, cash reconciled to all cash deltas, realized P&L reconciled to ending cash. Closing and reloading the document did not re-grant the initial balance. RU/EN controls worked.
- **PASS:** Same-origin tabs each requested $400 from one fresh $500 account. Only one fill was recorded; both tabs showed $100 after reload.
- **PASS:** All 12 routes loaded at both sizes without horizontal overflow or nonfinite numeric labels. Four real screenshots were inspected. No page/console errors, additional HTTP requests or sockets in the standalone flow; the served HTML is the only requested resource.
- **PASS:** A second test against a real Fastify server, an immutable Vite build and disposable PostgreSQL 16.2 (both migrations applied) registered an account, spent $50 SIM, persisted $450 plus its holding after reload/sign-out/sign-in, and showed the separate $500 guest account while signed out. No browser errors. No real financial operations.

Machine-readable Pages results: [trading-pages.json](docs/qa/trading-pages.json). Reproduce with `npm run build:offline && node tests/e2e/trading-pages.mjs` (optionally provide `PULSE_LEGACY_HTML` for the real upgrade check and `CHROMIUM_PATH` for a preinstalled browser). The signed-in case is `tests/e2e/trading-account.spec.ts`. This is a local Chromium check, not physical Android/iOS or multi-browser certification. Local game storage is not tamper-proof and clearing it starts a new guest profile. Market prices vary with tick; sample P&L values are not fixed returns.

## PulseX v1.2 — independent causal market and browser audit

**Market research boundary:** [market-observation.md](docs/research/market-observation.md) and [calibration-comparison.md](docs/research/calibration-comparison.md) describe the two genuine 15-minute DexScreener observations expressly selected by the user after Axiom required signup/login. No Axiom data were obtained; the measured API rolling counts/returns and the independent visible-dashboard samples are not individual swaps. The synthetic lifecycle/stress scenarios, private paper orders and AMM tape are game-only: the released client does not fetch real markets.

**Engine invariants — 6/6 independent groups passed.** Reproduce `npx vitest run engine/causality-qa.test.ts`:

- Raw tape is unique, chronological and bounded; execution notional = token quantity × mean execution price. For two adjacent swaps inside one second without an LP boundary, the execution price agrees with the geometric mean of the prior and next marginal pool marks (floating-point tolerance).
- Nonempty candles use first/last post-swap AMM marks and true bar extrema; empty seconds retain the preceding mark with exactly zero volume. All ten available intervals, including required 30S and retained 4H/1D, reconcile to raw per-bar notional; rolling 5m counts/volumes and 1h volumes reconcile to tape. Reserve ratio, liquidity and supply × price reconcile to quote/capitalization.
- Rewind/restart (same seed) does not leak future fills. Multiple NPC events produce real intrasecond shadows and clustered flow; quiet cohorts produce no artificial trades. Long seek at maximum supported tick remains finite with 1,000 active virtual listings.
- Same-second player buy and sell reach the corresponding private tape and chart, change the pool in the proper direction, preserve the constant-product invariant (within numerical tolerance), cash, positions and realized P&L, and leave the other player's/public branch unchanged. Existing old receipts and notes are preserved. Rare extreme lifecycle fixtures are explicitly synthetic, not estimated 15-minute market frequency.

**Long accelerated run:** [market-realism-soak.json](docs/qa/market-realism-soak.json), reproducible via `node --expose-gc --import tsx tests/e2e/market-realism-soak.mts`. Simulated 901 consecutive one-second snapshots for 120 and 1,000 markets each, followed by 168 hourly snapshots spanning one simulated week for 1,000. All **1,177,120 coin-row** numeric/identity/reserve/cap/volume checks succeeded; the weekly pass checked news/detail associations. Default seed comparative fixture, 120 × 900 seconds, same-token successive quotes: 107,862; 1,080 sampled 1s candles now **85 with real shadows and 938 with exactly zero notional**, versus **0 and 0** respectively on read-only v1.1 fixture. Largest sampled new default-session peak-to-trough drop 99.02%; isolated stress scenes produce larger upside and adverse scenarios.

| Laboratory metric (Node 24.24, x64, concurrent QA jobs) | Measured |
|---|---:|
| 120-market consecutive snapshot p50 / p95 | 1.55 / 22.29 ms |
| 1,000-market consecutive snapshot p50 / p95 | 10.67 / 28.71 ms |
| 1,000-market 30S × 60-bar chart p50 / p95 | 0.15 / 1.12 ms |
| 1,000-market after-GC heap at dense 900s | 92.96 MiB |
| Weekly cold hourly seek (1,000 markets, concurrent Chromium/test load) p95 / max | 1.013 / 2.823 s |

These measure accelerated calculations, not real-time seven-day server uptime, user-device memory certifications, guaranteed 60 FPS or a claim that arbitrary cold jumps are instantaneous. The 1,000-market engine capacity is distinct from the ordinary 120-market UI. Heap grows with listing/tape caching over this limited dense run; the engine bounds stored specs/candles and private flow history. The tests do not prove absence of all memory leaks.

**Full-stack regression:** all **17/17 original terminal** browser scenarios passed on a frozen 1.2 production UI served by real Fastify + disposable PostgreSQL 16.2 (2 migrations) + WebSocket, including 84 route/size checks, responsive navigation, charts, notes, account auth, research, Replay, filter and transport-drop/reconnect. [Terminal evidence JSON](docs/qa/market-realism-terminal-browser.json). The original signed-in $50 order on an arbitrary thin first listing was legitimately rejected by the new depth limit (HTTP 409, no debit). Regression now chooses an actual current liquid pool from the same authoritative public clock, and was rerun independently **1/1 PASS**, preserving $450 cash/holding across reload/sign-out/sign-in and distinct $500 guest funds. This is not presented as a single first-pass 18/18 run.

**Standalone browser regression:** full prior 1.2 candidate `3aaaf2665de34e167268ea223a206b006814a01004dcfd7ebbf8f73f05e5f6be` passed two genuine same-origin v1.1→v1.2 journeys (390×844, 1366×768), preserving an actual old $450 cash + position + receipt + study/list/note before new buy changing $450→$400 then partial sell; real personal tape and chart markers, cap/price, ten timeframes, 24 route/size checks, zero page/console errors or extra network/WS, same canvas node over 180 animation intervals at both sizes (p95 16.8 ms in those cloud tests). [Offline candidate results](docs/qa/market-realism-offline-precharts-polish.json). Final default-chart/LOG polish SHA-256 `9e316bc93844344f8743bccb475dd941468b404145afde2372ea1d617460b984`: fresh mobile bare #charts opens and pins a liquid current project with LOG active, $10 confirmed purchase gives $490 SIM, authoritative pool depth assertion and actual player marker verified. Final exact artifact reran both same-origin migration/buy/sell journeys successfully: prior $450 → $400 new buy → $412.66 mobile/$412.44 desktop partial sell, revision 3 and preserved old receipt/holding. Both sizes passed 12 routes, all intervals, cap/price, raw personal swap values and markers, with zero browser or network errors and zero chart canvas remounts. Final cloud chart frame intervals p95 50.0 ms mobile viewport and 16.8 ms desktop (180 samples each; max 99.9/283.3 ms). [Exact final browser JSON](docs/qa/market-realism-offline-final.json). All built-artifact journeys use real local Chromium 158, not mocked UI or physical iOS/Android.

Screenshots: [final default chart](docs/screenshots/realism-default-chart-390.png), [final price chart](docs/screenshots/realism-price-chart-390.png), [final capitalization chart](docs/screenshots/realism-cap-chart-390.png), [final desktop trading view](docs/screenshots/realism-trading-1366.png), [final desktop price chart](docs/screenshots/realism-price-chart-1366.png). Reproduce with `PULSE_LEGACY_HTML=/path/to/genuine-v1.1.html CHROMIUM_PATH=/path/to/chromium node tests/e2e/market-realism.mjs` after building the release HTML. Actual tested prices and P&L are examples of a fictional changing market, never investment returns.

**Integrated release checks:** 116/116 Vitest tests in 19 files with real PostgreSQL 16.2 and both checked-in migrations; after the final default-chart/LOG polish, targeted chart tests 9/9, TypeScript, ESLint, production and standalone builds, static source/asset scans and release secret check passed. Dependency audit reported 0 known vulnerabilities across 508 entries.

## PulseX v1.3 — persistent fictional participants and denser market flow

The release remains a self-contained fictional simulation. There are no live financial API calls, real wallets or redeemable payouts. New actors are finite-capital virtual accounts, not decorative labels on random market prints. This section compares game simulation output at the same seed/cadence; it is not additional real-world market research.

### Same-cadence activity comparison

[Read-only v1.2 baseline](docs/qa/crowd-v12-baseline.json) from commit `c27b6e0` versus [final v1.3](docs/qa/crowd-v13-theme-activity.json) (pre-theme comparison also retained at docs/qa/crowd-v13-activity.json): seed pulsex-lab-01, 120 markets × 31 snapshots (30 simulated seconds apart), **3,720 overlapping 30s/60s windows**, and 109,482 one-second candidate bars. Both releases use their actual default chart selector, not a future-picked winning project; v1.3 ranks recent sustained activity plus depth and known fictional listing lifetime.

| Simulated observation | v1.2 | v1.3 |
|---|---:|---:|
| Median swaps per preceding 30s across markets | 0 | 17 |
| p90 swaps per preceding 30s | 35 | 142 |
| Entirely inactive 30s windows | 2,199 (59.11%) | 643 (17.28%) |
| Sampled nonempty 1s candles | 14,659 (13.39%) | 49,711 (45.41%) |
| Sampled 1s bars with actual shadows | 5,662 (5.17%) | 15,536 (14.19%) |
| Default chart first 30s / next 30s | 116 / 114 | 182 / 159 |
| Default first 60s total swaps | 230 | 341 |
| Unique default-chart NPC IDs in first minute | 9 role-label IDs | 36 independent accounts |
| Default-chart actors taking both sides in first minute | 9 labels | 30 persistent accounts |

The new default also produced another 339 swaps in the following 60 seconds, and actual prints in 59 of its first 60 seconds. Quiet projects still exist; the game does not insert fake trades into their empty candles. The active-cohort median (rolling 5m ≥100 fills) decreased from 72 to 63 per 30s while observations meeting that definition expanded from 540 to 2,122/3,720. This is a wider active market, not a claim that every individual already-active token must become faster. Reproduce the same-cadence table with `engine/crowd-activity-comparison.mjs`: use Node's `--experimental-transform-types` flag and provide the archived source path, output JSON path and release label. The original source for the baseline can be reconstructed from its recorded commit.

### Independent causal and account audit

- Prior six exact OHLCV/reserve/AMM/rewind/wick/tail groups passed on the upgraded engine; standard nonempty mark candles use first/last actual post-swap marks, empty candles have no artificial volume.
- Three new independent groups in `engine/crowd-integrity-qa.test.ts` passed after using the sustained, past-only default selector. Every actual fill of sampled full listing histories was replayed against each actor's separate initial cash/inventory. No observed buy overdraws capital and no observed sell exceeds possessed tokens; final cash, holdings, counts and latest time reconcile to the public roster. Retained basis across successive windows reconciles to proportional cost removal and actual buys. The 36 identities, roles and starting inventory persist through direct seek, sequential replay and rewind; multiple actual actors take both sides.
- Actual 10s count and notional statistics reconcile to tape. A private game order adds a matching player print and changes that player's AMM pool without changing the shared NPC wallet roster or another branch. Existing v1.2 receipts/holdings are validated and retained; old-model price impact is not retroactively mixed into the new model.
- Legacy browser upgrade imports the old wallet to the new version-specific storage key exactly once. Old v1.2 documents can still update their old key while the new edition ignores those stale writes. Account/guest isolation, no second grant, immutable prior receipts and model-tag validation are separately covered by migration/security tests. Local storage is not tamper-proof; there is no real money.
- Lead's final independent benchmark warm p95 (Node cloud) 5.61 ms for 120 and 57.37 ms for 1,000 listings. These are simulation timings, not guaranteed runtime FPS or physical-phone certification; history is bounded and default UI uses 120. Large cold seeks may be slower. See benchmark artifacts for exact environment.

### Browser evidence

The initial built v1.3 candidate SHA-256 `75b8464e830cb2ac14d9fe5fb6a6f6e1ddaf30101199ee702e795fd61d576cba` was opened in genuine Chromium 158 at 390×844 and 1366×768. For 35+ elapsed seconds per viewport, actual rendered tape IDs changed and 124 new unique NPC rows were observed (45 buys,79 sells; 36 actors,22 taking both sides), 30 distinct displayed marks, continuously changing correct rolling counters and zero canvas replacements. Visible actor profiles exposed finite actual balances/positions and lifetime counts; invalid 0/negative/over-budget amounts did not debit. Real local buy 500→490 SIM and partial sell to 494.84 SIM persisted after reload. Zero page/console errors or additional HTTP/WS. [Initial live evidence](docs/qa/crowd-v13-live-initial.json).

A separate real same-origin v1.2→initial v1.3 journey preserved prior 450 SIM, holding, receipt, note/watchlist, added a new game buy/sell and tested all 12 routes and intervals at both sizes. A genuine old v1.2 tab remained open on mobile, later confirmed a $5 legacy order changing only its old ledger; modern wallet remained byte-for-byte unchanged after the stale write and reload. [Initial migration evidence](docs/qa/crowd-v13-migration-initial.json).

The sustained-selector frozen artifact (before the later requested fictional language-theme patch), SHA-256 `8d31b07e68d2a0e7abb7e5a442420ef308f98b1b12571c0b950e52760a50f7a3`, passed the same observations and both real migration scenarios. At 390×844, 35,205 elapsed ms yielded **188** freshly observed NPC rows (126 buy/62 sell); at 1366×768, 35,401 ms yielded **200** (132 buy/68 sell). Both had 36 distinct actors, 26/27 actors taking both sides, 35 tape-active seconds and 36 unique marks, 34 distinct consistent count states, no canvas remounts/errors or external network, and a real private buy/sell persisted. Sample cloud frame interval p95 33.4ms at each viewport; these are not physical-phone or guaranteed FPS measurements. [Pre-theme live evidence](docs/qa/crowd-v13-live-pretheme.json) / [migration](docs/qa/crowd-v13-migration-pretheme.json).

Independent 1,000-listing deterministic run (90 consecutive simulated seconds + initial row = 91,000 checked rows) had exactly equal SHA-256 snapshot hashes for sequential/direct seek and rewind in two separate engines. Warm p95 101.8ms under concurrent Chromium/test load, cold direct seek 2.65s, after-GC combined memory 167.5MiB for two engines. [Raw determinism evidence](docs/qa/crowd-1000-determinism.json). This does not claim cold seeks or future lower-power devices are instantaneous.

### Fictional Chinese-language meme theme (final request)

The theme is creative language metadata (Han display label and fictional story/profile), not a claim about a real market, people or nationality. Canonical existing coin IDs, English name and ticker remain unchanged; an additive themeName lets the Discover filter and chart show the new theme without duplicating reserves or breaking saved positions. Fresh seed already has themed listings. Seed pulsex-lab-01, tick 160 existing canonical LOCA11 / Loop Carousel (px-m6hq1n-0-2) now displays 熊猫滑板社; its finite funded NPC demand episode uses only actual large-holder purchases for tagged wave prints, with other buys and sells still following the same simulated accounts and AMM. The independent theme test verifies full actor cash/token reconstruction, true marked 5s candles and volume, stable old canonical identities and deterministic rewind; six themed/crowd tests passed together. Dedicated model fixture engine/cn-theme-wave.test.ts separately covers the full wave and correction.

**Exact final Pages HTML SHA-256 392f855fc5adc594228f0c155648a6d1fcb7807108d9c9f65a20e34f516ddf64:** focused Chromium 158 **2/2** (390×844, 1366×768), using the actual engine seed/tick persisted as normal simulated clock, no mock prices. Verified actual Discover theme filter and displayed labels, stable canonical ticker, visible active-wave badge, actual tagged swap row, Chinese-language bot profile, locally bundled Han font loaded, no horizontal overflow/console errors/additional network. [Final actual theme evidence](docs/qa/crowd-theme-browser-final.json), [mobile filter](docs/screenshots/crowd-theme-filter-390.png), [desktop filter](docs/screenshots/crowd-theme-filter-1366.png), [mobile fictional NPC profile](docs/screenshots/crowd-theme-profile-390.png). Final themed activity comparison in the first table records the exact final engine implementation, not the pre-theme candidate.

**Final themed artifact complete browser gate:** same exact SHA 392f855fc5adc594228f0c155648a6d1fcb7807108d9c9f65a20e34f516ddf64. Timed live chart observation passed both viewports: mobile 35,374ms with 200 new actually displayed NPC rows (132 buys/68 sells); desktop 35,268ms with 188 (124/64). Each showed 36 distinct actors, 27 actor IDs executing both sides, 35 active simulated seconds, 36 distinct quote marks, 34 consistent changing rolling counter states, zero chart canvas remounts/errors and no additional requests or WS. Verified actual actor profiles with balances/holdings/states, invalid-budget rejection, protected real SIM buy 500→490 and partial sell to 495.12/494.98, persisted after reload. Frame interval p95 50ms concurrent cloud browser load (not physical-phone FPS/chrome certification). [Final live browser evidence](docs/qa/crowd-v13-live-final.json), [mobile chart](docs/screenshots/crowd-live-chart-390.png), [desktop chart](docs/screenshots/crowd-live-chart-1366.png), [actual fictional actor profile](docs/screenshots/crowd-bot-profile-390.png), [desktop live tape](docs/screenshots/crowd-live-tape-1366.png).

Exact same final artifact also passed both full genuine v1.2→v1.3 upgrade journeys via real prior HTML. Existing 450 SIM plus old holdings/receipt/note preserved; validated new buy leaves 400 and partial sells leave 412.33/411.93 (revision 3). The mobile sample kept the real v1.2 stale tab running, performed a later $5 legacy order and confirmed no change to authoritative v1.3 ledger after reload. The newly segregated storage key prevents cross-version overwrite. At both sizes all 12 routes, all intervals, cap/price, visible real personal tape/markers, zero additional network/console errors and zero chart canvas remounts passed. [Exact final migration browser evidence](docs/qa/crowd-v13-migration-final.json). All measurements refer to nonredeemable simulated units, not returns on investment.
