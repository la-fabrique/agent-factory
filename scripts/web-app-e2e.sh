#!/usr/bin/env bash
# Usage: scripts/web-app-e2e.sh <factory-ui|evaluator-ui> [playwright test options…]
# The browser evidence (packages/<web app>/playwright-report/epics.ndjson) is read by npm run spec:status.
set -euo pipefail
cd "$(dirname "$0")/.."

app=${1:-}
case "$app" in
  factory-ui | evaluator-ui) shift ;;
  *) echo "usage: scripts/web-app-e2e.sh <factory-ui|evaluator-ui> [playwright test options…]" >&2; exit 2 ;;
esac

compose=(docker compose -f compose.yml -f compose.dev.yml -f compose.test.yml)
# The published agents are started by factory-api, not by Compose: down does not remove them.
trap 'echo "==> Arrêt de la pile"; scripts/remove-published-agents.sh; "${compose[@]}" --profile chat down --remove-orphans >/dev/null 2>&1; scripts/agent-runtime.sh down' EXIT

echo "==> Démarrage d'une pile neuve"
scripts/remove-published-agents.sh
"${compose[@]}" --profile chat down --remove-orphans >/dev/null 2>&1 || true
# The runtime creates the networks the platform joins.
scripts/agent-runtime.sh up
# factory-api starts the published agents from this image; Compose does not build it.
npm run --silent produced-agent:build
"${compose[@]}" up -d --build --quiet-pull --wait factory-api factory-api-without-evaluator evaluator-api dev-llm-proxy keycloak agent-registry factory-ui evaluator-ui
scripts/agent-runtime.sh apply

mkdir -p "packages/$app/playwright-report"
echo "==> Scénarios @e2e (navigateur) : $app"
"${compose[@]}" run --rm --build --no-deps "$app-e2e" "$@"
