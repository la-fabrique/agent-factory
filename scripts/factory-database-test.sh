#!/usr/bin/env bash
# Usage: scripts/factory-database-test.sh
# Runs the tests of factory-api's storage on an empty PostgreSQL, the image of the development stack, thrown away after.
set -euo pipefail
cd "$(dirname "$0")/.."

image=$(docker compose -f compose.yml -f compose.dev.yml config --images postgres)
# trust: the tests also sign in as the roles of the deployer and the evaluator.
container=$(docker run -d --rm -p 127.0.0.1::5432 --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust "$image")
trap 'docker rm -f "$container" >/dev/null' EXIT
# Over TCP: the temporary server that prepares the database listens on its socket only.
timeout 60 sh -c "until docker exec $container pg_isready -q -h 127.0.0.1 -U postgres; do sleep 0.5; done"

cd packages/factory-api
TEST_DATABASE_URL="postgres://postgres@$(docker port "$container" 5432/tcp)/postgres" node --test test/postgres-storage.test.ts
