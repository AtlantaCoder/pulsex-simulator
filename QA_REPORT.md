# PulseX · independent verification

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
