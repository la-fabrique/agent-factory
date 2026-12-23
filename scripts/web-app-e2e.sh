#!/usr/bin/env bash
# Usage: scripts/web-app-e2e.sh <factory-ui> [playwright test options…]
# The browser evidence (packages/<web app>/playwright-report/epics.ndjson) is read by npm run spec:status.
set -euo pipefail
cd "$(dirname "$0")/.."

app=${1:-}
case "$app" in
  factory-ui) shift ;;
  *) echo "usage: scripts/web-app-e2e.sh <factory-ui> [playwright test options…]" >&2; exit 2 ;;
esac

compose=(docker compose -f compose.yml -f compose.dev.yml -f compose.test.yml)
trap 'echo "==> Arrêt de la pile"; "${compose[@]}" --profile chat down --remove-orphans >/dev/null 2>&1; scripts/agent-runtime.sh down' EXIT

echo "==> Démarrage d'une pile neuve"
# A stack:up left running holds real published agents, which Compose does not know.
scripts/remove-published-agents.sh
"${compose[@]}" --profile chat down --remove-orphans >/dev/null 2>&1 || true
# No published agent runs here: the agent deployer is a mock.
scripts/agent-runtime.sh network
# factory-api and the assistant take their binary from this image; Compose does not build it.
npm run --silent docker-agent:build
"${compose[@]}" up -d --build --quiet-pull --wait factory-api factory-api-without-evaluator dev-llm-proxy keycloak agent-registry factory-ui
scripts/agent-runtime.sh apply

mkdir -p "packages/$app/playwright-report"
echo "==> Scénarios @e2e (navigateur) : $app"
"${compose[@]}" run --rm --build --no-deps "$app-e2e" "$@"
