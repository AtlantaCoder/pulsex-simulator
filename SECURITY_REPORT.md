# PulseX: independent defensive security review

**Scope:** the owned PulseX source-release candidate; Fastify HTTP/WebSocket server, Prisma/PostgreSQL persistence, browser client, dependency lock, CI and container configuration. Tests used local synthetic accounts and a disposable PostgreSQL 16.2 cluster. No third-party service was tested. This is a source review and targeted regression suite, not a penetration test or certification. No verified Critical or High finding remains in the reviewed application. Read the limitations below.

## Evidence & reproduction

- **Follow-up availability / encoded-path review: 16/16 passed** across two files in 24.60 s (6 newly authored quota/alias checks + 10 previously authored DB security checks rerun; not 16 additional unique tests). See follow-up section.
- **Combined reproduction: 31/31 passed** across four files in 31.05 s in the dedicated rerun, zero failures or skips. This includes the 28 + 1 + 2 below, not 31 additional tests.
- **28/28 server checks passed** in one isolated run: 18 existing functional/security integration checks plus **10 independently authored** security regressions. Real PostgreSQL, actual API handlers and real WS transport for the integration subset. Verified origin policy, password storage, cross-user separation, session expiry/logout, read-only sockets, rate limiting, size limits and serialized mutations.
- **1/1 independent React DOM test passed**: a saved replay label containing markup and an ampersand is displayed verbatim without creating an element. Two client-side identity-switch regressions complement the server tests. These totals count individual checks, not unique vulnerabilities.
- `npm audit --json`: **0 advisories** at review time across **508 logical dependencies**, including dev dependencies. The release lead previously reported advisories during installation; the audited lock pins patched static-serving and Prisma transitive dependencies. Prisma generation and DB-backed tests were repeated on the updated lock. A clean registry audit does not detect every supply-chain issue.
- `node scripts/check-security-static.mjs`: five high-risk source patterns plus six credential-indicator families; no matches in the audited application/production-text snapshot. Also reviewed actual rendering sites, Prisma uses, session lifecycle and browser transport. `node scripts/check-release.mjs` passed on an isolated candidate Git index (including dotfiles); it prints path/line only on a match. No prior repository history existed in this checkout at the review boundary. Re-run the release check on the **exact final staged tree** before publication. Neither regex scanning nor binary-file review guarantees absence of every secret.
- TypeScript and ESLint ran on the reviewed changes. The test-specific DSN is now mandatory; production DATABASE_URL alone cannot silently select a target for DB tests.

From a clean checkout after `npm ci` and `npm run db:generate`:

```sh
scripts/with-test-postgres.sh sh -ec 'npm run db:migrate; npx --no-install vitest run server/security.regression.test.ts server/backend.integration.test.ts client/src/security-boundaries.test.tsx client/src/session-sync.test.ts'
npm run typecheck && npm run lint && npm run build
node scripts/check-security-static.mjs
npm audit
# After staging only the intended deliverables, before committing/pushing:
node scripts/check-release.mjs
```

## User checklist

| Control | Status | What supports the status |
|---|---|---|
| Input validation | PASS | Exact key sets, length bounds, finite integral indices, enums and known market IDs. Invalid fields, coin IDs, settings and note lengths checked. |
| Safe user text | PASS | React text children / textarea values, never application-authored innerHTML. Literal markup persisted as data; independent saved-label DOM test. |
| XSS prevention | PASS | Reviewed app sinks and asset URLs; static checker; live CSP restricts scripts to origin, bans inline event handlers/eval; text boundary test. Not a comprehensive XSS fuzz campaign. |
| Parameterized DB access | PASS | All dynamic DB access uses typed Prisma calls or tagged bound parameters; raw queries are fixed SQL or fixed templates with bound UUIDs. No Unsafe query API in application. |
| Authentication | PASS | Locally verified salted password checks, duplicate registration, invalid credentials, anonymous response and authenticated profile projection. |
| Access control | FIXED | Session is sole authority. Cross-account reads/writes rejected; caller cannot select a player ID. Fixed stale signed-in tab switching identities: client sends expected actor, server compares against cookie before writes/logout, UI refreshes rather than retrying. Independent tests verify both accounts’ states. |
| Session safety | PASS | Opaque random 32-byte tokens, only SHA-256 digest persisted; 7-day expiry, 8 active sessions/account cap, rotation, logout revocation. Verified expiry and rejection of duplicate/wrong cookie names. HTTPS mode enforces __Host-, Secure, HttpOnly, SameSite=Strict, Path=/; actual TLS terminator not provisioned. |
| CORS / cross-site requests | FIXED | Matched-route policy now covers encoded aliases; verified private reads/writes. Exact browser origin allowlist, no reflected wildcard or credentialed cross-origin reads. Cross-site Fetch Metadata rejected; changing requests require JSON. Foreign origin, media type and no-ACAO verified. No-origin clients are not automatically trusted: private routes still require valid cookie. |
| Rate limiting | FIXED | Separate per-IP public static (6000/minute) and API (240/minute) counters, unchanged lower registration/login/mutation quotas. Matched route determines budget. Independent exhaustion and separation tests observed 429 at exact boundaries. Limits are per process; proxy caveat below. |
| WS messages | PASS | Clock-only server-push channel; client data messages not supported. Only minimal public metadata emitted. Typed incoming clock validation in the app, max payload, client caps, heartbeat and backpressure. Read-only frame and reconnect regression verified. |
| Server-verified account progress | PASS | Canonical server seed/tick, known project IDs, server-calculated baseline/case score. Client-supplied XP rejected; incorrect responses and future bookmarks tested. Guest data is not trusted/imported. |
| Duplicate event handling | PASS | Identified studies and graded cases award once; replay bookmarks deduplicate on tuple. Concurrent duplicate tests assert one XP award / one bookmark. |
| Concurrency | PASS | Per-player row lock and atomic transaction, no read-modify-write outside transaction for authoritative updates. Simultaneous different mutations preserved. |
| No client secrets | PASS | No credential in client configuration, account cookie unreadable to scripts; scan of app and built JS/CSS/HTML found no configured credential indicators. Guest data and UI preferences only in local storage. |
| No repository secrets | PASS | Candidate Git-index release scan; ignore rules exclude local environment, credentials, results/dumps. Empty .env.example only. No pre-existing history; final publication history beyond candidate is not attested by this audit. |
| Dependencies | FIXED | Updated static serving and locked patched deepmerge-ts/effect; independently reran full registry audit (zero findings); dependency installation, Prisma, real regression tests passed on audited lock. |
| HTTP headers | FIXED | Cache policy now covers encoded route aliases and early API rejections; public content-hashed assets alone are immutable. Verified CSP, frame-ancestors none, nosniff, no-referrer, non-cacheable account data and HSTS in configured HTTPS mode. Inline *style* is specifically retained for chart/layout; scripts are not permitted inline on server edition. |
| Exceptions | PASS | Controlled errors; invalid JSON response contains only safe message. DB/startup failures suppress internal connection strings; no request-body logging. |
| Request size | PASS | 8 KiB HTTP parser limit, 1 KiB WS maxPayload; actual oversized HTTP request returned 413. Socket data forbidden regardless of size. |
| Password storage | PASS | Node scrypt with per-account random 16-byte salt (N=32768, r=8, p=3), constant-time comparison, dummy derivation and bounded concurrency. Verified two accounts with same password receive distinct hashes. Passwords not stored in client persistence. |
| No hidden admin functions | PASS | Route inventory & client inspection found no administrator, money movement or privilege-setting endpoints. Explicit route checks returned 404. |
| Other users’ data | FIXED | Public market only carries seed/time/count/revision; session-scoped progress and hashed credentials. Account switch protection above prevents stale tabs applying one player's intent to another; no private data exposed by WS. |

## Additional findings, boundaries and operational residuals

- **Medium, fixed:** a browser tab with an old in-memory identity could submit a mutation or sign-out using a newer identity's cookie in the same profile. Fixed end to end; directly exercised both matching and mismatched account assertions. The assertion never authenticates the request and is not accepted as a principal.
- **Low, fixed:** integration tests previously accepted a generic DATABASE_URL fallback. They now require an explicitly selected PULSE_TEST_DATABASE_URL. Disposable harness and CI set it intentionally.
- **Informational:** CI permissions are contents:read; third-party GitHub Actions reference full commit SHAs, checkout credential persistence is off; no pull_request_target or privileged publishing job. Docker uses a non-root app, pinned base image, no-new-privileges, dropped app capabilities and a private DB network. These are configuration observations.
- **Informational:** the open-source deterministic engine makes study answers discoverable in the client/source. Scores reflect server-checked actions, not proof of unaided human analysis. There are no prizes, economic activity or competitive financial claims; guest state is intentionally editable and local.
- **Informational:** positional proxy address trust is disabled by default. Behind a reverse proxy, multiple clients may share an IP quota. Before a large deployment configure a tested trusted proxy/edge configuration, per-client abuse controls and a distributed rate store where appropriate. Avoid broad trustProxy or widening origin rules.
- **Informational:** browser profile sharing also shares guest notes; authenticated server sessions are isolated, but an unlocked browser signed in as someone remains their session. The source release provides no managed TLS/backup service, identity recovery, MFA, account deletion UI or incident response staff.
- **NOT TESTED:** live Internet deployment/TLS termination, final GitHub-side branch protection and CI outcome, registries beyond npm audit, platform-secret scanners on published commits, independent review of every transitive package, backup restoration, multi-node stress, runtime container confinement or comprehensive browser fuzzer. Local Docker daemon unavailable in this environment; configuration checks do not prove an image build. See QA_REPORT.md / current CI for any separately tested items.
- **Scope:** no exchange feeds, wallet connection, real token custody, financial transactions, gambling or payment services. The one optional chart-library attribution is a conventional external hyperlink, not an integration.

**Offline edition check:** the optional single-file guest build does not provide sign-in or a server session. On a generated artifact we independently recomputed the bundled module SHA-256 and matched its CSP allowlist, verified `connect-src 'none'` and no external script-src tags; this is a build-artifact check, not an assurance for modified copies or browser extensions.

## Follow-up: route-aware public-asset request budget

QA reproduced a real availability defect: repeated full page loads of documents/fonts/chunks consumed the shared API IP budget, leading to asset 429 responses and failed initialization. The lead separated IP counters by **matched static handler** (GET/HEAD wildcard: 6000/minute) and other ordinary matched API routes (240/minute), preserved the independent login (12/10 minutes), registration (7/10 minutes) and progress (90/minute) route caps, and enabled immutable caching only for successful content-hashed public JS/CSS/WOFF2 files. Limits are not authentication and remain per-process; high-volume external deployments need tested edge abuse controls.

An independent regression against real Fastify routing and an ephemeral static fixture uncovered a second existing issue: the framework matched a percent-encoded spelling of an API path to its true API handler and charged the correct API rate bucket, but the raw-URL-only origin/cache guard missed that spelling. No reflected ACAO or unauthorized DB access was shown; the missing policy could nevertheless allow an alternative path to skip origin checks and omit the private-response caching header. **Medium, fixed:** both the matched route and conservative raw prefix now select the protected boundary. The response hook forces `no-store` on all protected responses, including early rate-limit rejections. An authenticated regression verifies that a different-origin read or write and a wrong-media-type write through the encoded alias are rejected and do not change state; a permitted same-origin request still works.

**Six independent regression groups passed**, plus the ten earlier security regression checks rerun (16/16, zero skipped; PostgreSQL 16.2, 24.60s). Test evidence:

- After hundreds of static GET/HEAD requests, the API retained its full 240-request budget; API 241 was rejected, successful public assets still loaded, and another IP retained its own budget.
- 6000 static HEAD requests succeeded in the fixture; request 6001 was rejected while that IP's API remained available.
- Login/register/progress limits remained 12/7/90 in the expected windows and produced 429 on the next request.
- Fourteen alternate encoded/path/query forms were exercised: any actual JSON API success used the API cap, enforced `no-store` and rejected an unrelated origin. No static URL masqueraded as an API response.
- A private profile/mutation alias used real cookie-authenticated local state; foreign-origin access was denied. Early API 429 carried `no-store`.
- Only successful content-hashed public assets got immutable cache headers. HTML, API, unversioned/missing assets did not receive immutable headers.

Reproduce: `scripts/with-test-postgres.sh sh -ec 'npm run db:migrate; npx --no-install vitest run server/security-rate-limit.test.ts server/security.regression.test.ts'`. TypeScript and ESLint also passed after this patch.

## v1.1 — independent review of the fictional SIM exchange

**Boundary:** this is a single-player simulation. The initial 500 SIM has no monetary value, cannot be purchased, transferred or redeemed, and is not cryptocurrency. Real trading feeds, wallets, payment providers and custody were not added. The v1 findings above are historical; this section covers the new game-account functionality.

| Verification | Status | Evidence |
|---|---|---|
| Initial grant and existing accounts | PASS | Real PostgreSQL 16.2 migration with a populated v1 fixture preserved unrelated progress and added the 500-SIM account only where missing. A row with an existing ledger was unchanged. Repeated reads of independent new players returned the same grant, not additional credits. |
| Owner-only execution and authoritative price | PASS | Real cookie-authenticated Fastify requests; a missing session, mismatched actor, foreign Origin, client-supplied price, fee, cash or target-player ID could not change either account. Valid fill used the canonical seed/tick quote, not the client budget as a price. Bound SQL and an existing account row lock are used within one transaction. |
| Simultaneous orders, retries and limits | PASS | Two concurrent requests spending 400 SIM each against a single 500-SIM balance settled one. Exact retry returned unchanged state, changed intent with same ID failed. Oversized purchase, oversell and unacceptable quote did not mutate the ledger. An entire held position could be sold without negative quantity. Server order keys survive visible-history rotation. |
| Ledger corruption and numeric bounds | FIXED | Before hardening a malformed zero-revision ledger could contain a zero-cost positive position. The validator now rejects this impossible state and reconstructs quantity and basis where the full history is available. The regression covers malformed numbers, negative balances, invalid market quotes and the zero-cost case. A malformed persisted account refuses a trade instead of reminting 500. |
| Conservation and rounding | PASS | 130 same-price fractional round trips (260 successful fills, exceeding the visible 100-fill history) left no position or positive risk-free return: cash plus open basis remained consistent with the original grant and net realized result. Replaying a retired order did not settle again. Settlement uses integer cents/lots and BigInt notional arithmetic. |
| Guest and account separation | PASS (source review) | Guest and server state use different persistence paths. Guest commits serialize using Web Locks or an IndexedDB transaction; successful completion depends on storing the result locally. Authenticated orders use the session endpoint, and the captured actor is checked. Pages uses an offline bundle, not server-backed authentication. |

**Evidence:** The two independent files `engine/trading-integrity.test.ts` and `server/trading-security.test.ts` passed **8/8 groups**, with no skips, after the fix on a fresh PostgreSQL 16.2 database. The separate populated migration probe passed. Reproduce the 8 tests with `scripts/with-test-postgres.sh sh -ec 'npm run db:migrate; npx --no-install vitest run engine/trading-integrity.test.ts server/trading-security.test.ts'`. The candidate Pages HTML included exactly one inline module, with a matching SHA-256 CSP hash and `connect-src 'none'`.

**Limitations:** Local guest state is intentionally not an anti-cheat or authorization boundary. Editing origins’ storage, clearing data, switching browsers, or creating another account can restart an independent game. Do not convert this ledger to money, rewards or competitive stakes. The server persists one short receipt key per accepted trade; production operators must plan capacity and abuse monitoring. Multi-node load and crash recovery were not stress-tested for this release. No confirmed open Critical or High issue in the reviewed change; this is not a blanket security guarantee.
