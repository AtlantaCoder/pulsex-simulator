#!/usr/bin/env bash
# Runs a command against an isolated, automatically removed PostgreSQL database.
# Requires initdb, pg_ctl, psql and createdb in PATH and a non-root OS user.
set -euo pipefail
umask 077
if (($# == 0)); then echo 'Usage: scripts/with-test-postgres.sh command [args...]' >&2; exit 64; fi
if [[ "$(id -u)" == 0 ]]; then echo 'Run as an ordinary non-root local user.' >&2; exit 64; fi
for bin in initdb pg_ctl psql createdb node; do command -v "$bin" >/dev/null || { printf 'Missing %s\n' "$bin" >&2; exit 69; }; done
tmp="$(mktemp -d)"
trap 'pg_ctl -D "$tmp/data" -m fast -w stop >/dev/null 2>&1 || true; if test -n "$tmp" && test -d "$tmp"; then rm -rf -- "$tmp"; fi' EXIT
port="${PULSEX_PG_TEST_PORT:-$(node -e 'const s=require("node:net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')}"
[[ "$port" =~ ^[0-9]{1,5}$ ]] || exit 64
node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))' >"$tmp/pass"
initdb -D "$tmp/data" -U pulsex --pwfile="$tmp/pass" --auth=scram-sha-256 --no-locale --encoding=UTF8 >/dev/null
pg_ctl -D "$tmp/data" -l "$tmp/pg.log" -o "-h 127.0.0.1 -p $port -c unix_socket_directories=''" -w start >/dev/null
PGPASSWORD="$(cat "$tmp/pass")" createdb -h 127.0.0.1 -p "$port" -U pulsex pulsex_test
export DATABASE_URL="postgresql://pulsex:$(cat "$tmp/pass")@127.0.0.1:$port/pulsex_test"
export PULSE_TEST_DATABASE_URL="$DATABASE_URL"
printf 'Disposable PostgreSQL (%s), loopback-only.\n' "$(psql "$DATABASE_URL" -At -c 'SHOW server_version')"
"$@"
