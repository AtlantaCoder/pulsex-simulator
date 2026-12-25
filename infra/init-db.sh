#!/bin/sh
set -eu
# psql reads the secret from its environment, not process arguments or SQL logs.
psql -v ON_ERROR_STOP=1 --username postgres --dbname pulsex <<'SQL'
\getenv app_pw PULSEX_DATABASE_PASSWORD
CREATE ROLE pulsex_app LOGIN PASSWORD :'app_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
REVOKE ALL ON DATABASE pulsex FROM PUBLIC;
GRANT CONNECT ON DATABASE pulsex TO pulsex_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO pulsex_app;
SQL
