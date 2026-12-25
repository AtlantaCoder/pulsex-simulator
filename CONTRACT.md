# Runtime contracts

- The engine is a pure, seeded TypeScript module. Its public types live in [engine/src/types.ts](engine/src/types.ts), operations and history resolution in [engine/README.md](engine/README.md). Neither rendering nor player input can alter the canonical price tape.
- Market time is an integer tick. A server restart retains the world creation epoch and seed in PostgreSQL. Reconnecting clients reconstruct the current frame; replay uses a separate engine instance and cannot advance or rewind the public world.
- A single origin serves the browser, HTTP endpoints and WebSocket endpoint. The exact message and mutation shapes are in [server/API.md](server/API.md). Authentication is session-cookie based, not derived from visible profile fields.
- Anonymous progress belongs to the browser. Account mutations are commands validated and scored on the server. Changing identity does not merge a guest portfolio into an account.
- A price, market cap, liquidity or volume always has an **in-game** unit. An entry in a portfolio is an observed baseline, not a balance, stake or order. Every dispatch and participant identity is fictional.

For structure, deployment and operational limits, see [architecture](docs/ARCHITECTURE.md), [deployment](docs/DEPLOYMENT.md), [QA](QA_REPORT.md) and [security](SECURITY_REPORT.md).
