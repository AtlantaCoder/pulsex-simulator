# Running and deploying PulseX

The release consists of **one HTTP/WebSocket server and one PostgreSQL database**. There is no exchange, market-data feed, API key, payment processor, wallet or real token. A static host alone cannot provide registration, shared time or persistent account progress. A GitHub repository is a source release, not a hosted game server.

## Local production-shaped installation

Requirements: current Docker Engine with Docker Compose v2 and Node.js 24 to generate a local configuration. Ports below bind to loopback; the supplied database is not published to the host. Run in the directory containing `docker-compose.yml`:

```sh
node scripts/init-env.mjs
docker compose config --quiet
docker compose up --build -d --wait
node scripts/smoke.mjs
```

Open **http://localhost:4000** (use the exact configured hostname). The generated .env file is private, mode 0600 on POSIX; the generator **refuses to overwrite it**. It sets distinct random passwords for PostgreSQL bootstrap and the non-superuser application role. Do not copy the passwordless example into production. Do not publish output from `docker compose config` without `--quiet`, which expands credentials.

The API container runs as `node`, with capabilities dropped and a read-only root filesystem. On boot it applies checked-in Prisma migrations, then serves the built Vite application, API and socket at the same origin. PostgreSQL initializes application credentials only on first startup of an **empty** named volume. Changing passwords in .env alone does not rotate existing roles. Use authenticated database administration and coordinate application credentials when rotating. Back up before upgrades.

```sh
docker compose ps
docker compose logs --tail=80 app
docker compose down                # stops services; preserves named data volume
```

Do not use `down -v` on any installation whose saved progress matters. Logs and dumps may contain private data: do not post them publicly.

## Developing on the host

Requires Node.js 24, npm and PostgreSQL. To use the optional local-only database port:

```sh
node scripts/init-env.mjs --dev    # fresh development checkout only
docker compose -f docker-compose.yml -f compose.dev.yml up -d --wait db
npm ci
npm run db:generate
npm run db:migrate
npm run dev
```

Open **http://localhost:5173**. Vite proxies /api and /ws to port 4000; APP_ORIGIN must match the browser's real origin. If .env already exists, preserve the two DB passwords and only edit APP_ORIGIN. The optional DB port is 127.0.0.1:55432. An external PostgreSQL instance can be used instead by setting DATABASE_URL for all migration/application processes. Use a dedicated schema owner without superuser, replication, role or database creation privileges.

For a **host production build** with an existing PostgreSQL database: set DATABASE_URL and APP_ORIGIN; run `npm ci && npm run db:generate && npm run db:migrate && npm run build`, then `NODE_ENV=production npm start`. Deploy the *same* engine version to client and server.

## Release verification on a clean checkout

```sh
node scripts/check-release.mjs      # scans tracked files; requires Git checkout
npm ci && npm run db:generate
npm run typecheck
npm run lint
npm audit --audit-level=high
npm run db:migrate
npm test                           # read DB-testing note below
npm run build
npx --no-install playwright install --with-deps chromium
npm run test:e2e
```

Run tests only against a **disposable** PostgreSQL database. The DB integration suite needs an explicit PULSE_TEST_DATABASE_URL and the schema already migrated. Export both to the same disposable database; never use production. If PostgreSQL binaries are on PATH, this command creates an isolated loopback cluster, runs migrations + tests, then removes only that newly created cluster. Run as an ordinary non-root user:

```sh
scripts/with-test-postgres.sh sh -ec 'npm run db:migrate; npm test'
```

The CI workflow runs checks on Linux and, independently, builds the Docker image, starts the real two-container stack, runs health/market/HTML smoke probes, and exercises the browser. The pipeline has read-only GitHub token permissions and no publish operation; test databases on each runner are disposable. See [QA_REPORT.md](../QA_REPORT.md) for what was actually executed in the measured environment versus what is configured.

## An internet-facing deployment

Provision a Linux host or container service with persistent PostgreSQL, a TLS reverse proxy, WebSocket upgrade support and a backup policy. Keep the DB unreachable from the public Internet. Point a trusted HTTPS domain at the proxy, set APP_ORIGIN exactly to that HTTPS origin, then route HTTP and WebSocket requests to the app (port 4000). Do **not** broaden CORS to all origins or disable origin/session checks to work around an incorrect hostname. Use a single application replica for this edition; scale only after inspecting instance-local rate limiting and clock policies.

At minimum verify `/healthz`, `/api/market`, registration, logout, a simulated investigation, persisted progress after restart and WS reconnection. Monitor readiness, DB connections, latency, disk usage and error rates. Do not log passwords, cookies or complete request bodies. Restore encrypted, access-controlled DB backups onto a **separate** test instance periodically. Test the upgrade and rollback on a copy: rolling back code alone cannot automatically undo schema changes.

**No hosting account, paid infrastructure or external domain is provisioned by this guide.** The billed resources and terms of any host are an operator decision. The provided game never requires network access to a trading API.

## Failure indicators

| Symptom | Check |
|---|---|
| DB password rejected on an existing volume | Restore matching credentials or rotate DB roles explicitly; never delete existing data merely to resolve a mismatch. |
| POST rejected / login does not persist | Compare browser origin, protocol and hostname with APP_ORIGIN; ensure the HTTPS proxy preserves the origin and upgrade path. |
| Page available but no live clock | Check both /healthz and WebSocket upgrade for /ws. Do not proxy only static files. |
| Works on host, not on another phone | Default bind is intentionally loopback. Expose behind a configured TLS proxy, never by opening the database. |
| Server not ready after migration | Check app logs privately, database privileges, free disk space and that checked-in migrations are present. |

## Infrastructure evidence in the preparation environment

- Docker Compose v2.39.3 (binary checked against the upstream SHA-256 manifest) accepted both the release and local-development Compose configurations. It resolved precisely two services: db and app.
- A scratch PostgreSQL 16.2 cluster successfully executed the shipped initialization script, and Prisma applied the checked-in migration as pulsex_app. PostgreSQL reported superuser = false, create role = false and create database = false for the runtime role.
- A clean .env was mode 0600; a second invocation of the initializer rejected overwriting it.
- Local Docker image execution was **not verified on this runner**: an attempted build could not access a Docker daemon/socket, even after an ordinary authorized retry. The GitHub CI recipe includes the image build and production HTTP smoke test. Treat it as unexecuted until a successful CI run is recorded.

### Static guest release and separate public-context feed (1.8+)

`npm run build:offline` produces two guest files with identical hashed inline application code: `dist-offline/PulseX-Offline.html` prohibits all runtime connections; `dist-pages/index.html` permits only the fixed public data URL `https://raw.githubusercontent.com/AtlantaCoder/pulsex-simulator/news-feed/news-feed.json`. Publish the hosted HTML to the existing GitHub Pages branch `gh-pages`; never copy its broader connection policy into the downloadable offline file. Verify both with `node scripts/check-pages-build.mjs <artifact>`.

The dedicated `news-feed` branch begins with exactly one regular normalized public JSON file. The hourly `real-news-refresh.yml` workflow uses trusted checked-in source and fixed no-registration publisher RSS sources, bounds/validates title/source/date/URL metadata, and only writes the JSON file with scoped job permissions and ordinary fast-forward push. It cannot change app code, deploy private data, or invoke simulated trading actions. Raw GitHub delivery avoids relying on bot-token commits triggering GitHub Pages rebuilds. Existing and future app releases should not overwrite or reset the independently advancing data branch. Disable the workflow to stop automatic refresh; the app retains a visibly dated bundled/cache fallback. Source availability and GitHub schedule execution are best effort.
