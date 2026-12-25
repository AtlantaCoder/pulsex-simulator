# Contributing to PulseX

PulseX is an educational market-observation game. Do not introduce wallets, external trading APIs, real-asset prices, betting, cash-in/out, deceptive news presented as real, or practical fraud instructions.

1. For a simulation change, add a fixed-seed regression test in `engine/`. State time boundaries and reproduce the same event sequence without a network or wall clock.
2. For mutations, validate input on the server, derive the owner from the session and award progress idempotently. Never accept a client-computed score, price or user ID as authoritative. Keep public layers separate from account data. See [the API contract](server/API.md).
3. For front-end changes, cover mouse, touch and keyboard use; support both languages, low-power and reduced-motion preferences. Explain any screenshot changes.
4. Use a disposable PostgreSQL instance; never run destructive tests against production or personal data. After `npm ci` and `npm run db:generate`, run the checks in [the deployment guide](docs/DEPLOYMENT.md). Attach reproduction steps and the actual results.
5. Keep PRs small, add tests and update documentation. Never commit secrets, generated dependency directories, production dumps or personally identifiable information. Follow [SECURITY.md](SECURITY.md) for private vulnerability reports.

Project contributions use the MIT license. Retain all applicable third-party notices when redistributing builds.
