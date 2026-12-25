# Changelog

## 1.1.0 · Paper trading
- New guest and account paper ledgers start at $500 SIM. Virtual orders have no real financial value.
- The live coin screen previews and fills a simulated market order; the portfolio shows holdings, cost basis, cash, gains/losses and trade receipts alongside earlier observations.
- Spread and estimated market impact depend on the simulated market; the fill discloses its fee. No deposits, cash-outs, financial integrations or external market data.
- The Pages guest edition stores play on this browser. The full-stack edition persists an authenticated player’s own ledger. Older research progress remains separate.

## 1.0.0 · First edition

PulseX introduces a fictional market clock shared by the client and server, an investigative terminal and persistent player progress. It does not connect to financial services or execute trades.

The project includes a reproducible installation, PostgreSQL schema migrations, container definitions and a read-only GitHub Actions verification pipeline. Measured test coverage, release findings and environment limits are kept in [QA_REPORT.md](QA_REPORT.md) and [SECURITY_REPORT.md](SECURITY_REPORT.md); a feature list is not a test result.
