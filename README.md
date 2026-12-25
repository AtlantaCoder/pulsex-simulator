# PulseX · Market Observatory

**[Play PulseX in the browser](https://atlantacoder.github.io/pulsex-simulator/)** · Guest edition hosted on GitHub Pages. Progress stays on this device. The server-backed version with accounts and synchronized progress is included in this repository.

**A browser game about how a story spreads, not a trading platform.** Follow a fictional headline, compare the projects it inspires, and investigate whether observed activity supports the claim. Save a frame to replay the same sequence later.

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

## Your first investigation

1. Open **Pulse**. Look across New Pairs, Final Stretch and Migrated. Compare activity, holder distribution and the warning signals rather than relying on one percentage.
2. Select a project. Switch among nine time intervals, compare candles with volume, and inspect its participants. Open a marked headline to see the in-world source and propagation trail.
3. Add the project to the **observation portfolio**. This records a reference point, not an order. Write a note about the evidence you expect to see next.
4. In **Investigations**, select the explanation supported by the evidence. The first submitted answer counts; the debrief explains the result from a defender’s perspective.
5. In **Market Replay**, choose a featured scenario or enter a seed. Pause, step, change speed or perspective, and save a labeled frame. Replay never changes the live market.

| Area | What it does |
|---|---|
| Discover · Pulse · Trending | Explore the event-driven market by stage, search, filters and movement. |
| Charts | Candle/line and volume, news and evidence markers, historical timeframes, interactive crosshair and full-screen view. |
| Watchlist · Portfolio | Save projects and compare their development with the point when observation began. |
| News | Fictional authors, source trails, corrections, related projects and community responses. |
| Market Replay | Reproduce an observation from its seed and tick at 0.5×, 1×, 2×, 5× or 10×. |
| Investigations · Achievements | Evidence-based cases, explanations, study milestones and accuracy. |
| Profile · Settings | Guest/account identity, persistent progress, language, reading density and lower-power preferences. |

The default shared world has **120 active projects**. The engine allows up to 1,000 per instance. It models attention, community, market sentiment, liquidity, concentration, news cycles and nine NPC roles. All projects, providers of news, events, avatars and balances shown are fictional. There are **no wallets, orders, deposits, cash-outs, prizes, external price feeds or exchange integrations**. No real money is involved.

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
