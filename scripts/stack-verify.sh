#!/usr/bin/env bash
# Usage:
#   scripts/stack-verify.sh                       full run, without @slow scenarios
#   scripts/stack-verify.sh --slow                @slow scenarios only
#   scripts/stack-verify.sh <epic>… [options]     targeted run, @slow included; cucumber-js options (--tags, --name…)
#   scripts/stack-verify.sh --failed              reruns the scenarios that failed last time (reports/rerun.txt)
#   scripts/stack-verify.sh --real-llm [epic…]    against the real LLM (key from .env), run by hand from time to time
#   scripts/stack-verify.sh --check               dependencies, npm run check and the tests of the factory storage, without the stack
#   scripts/stack-verify.sh --ci                  continuous integration: full run, @slow run and browser proofs on
#                                                 one stack, without npm run check (its own --check job)
# Browser proofs (@e2e) run only with --ci or npm run <web app>:e2e: the local runs stay on the API.
# Targeted and real-LLM runs write separate reports: spec:status only counts the full and @slow runs.
set -euo pipefail
cd "$(dirname "$0")/.."

reports=packages/dev-test-agent/reports
cucumber=()
compose_files=(-f compose.yml -f compose.dev.yml -f compose.test.yml)
profile=partial
mode=local
if [ "${1:-}" = --check ] || [ "${1:-}" = --ci ]; then
  [ $# -eq 1 ] || { echo "usage: scripts/stack-verify.sh $1" >&2; exit 2; }
  mode=${1#--}
  shift
elif [ "${1:-}" = --real-llm ]; then
  shift
  compose_files+=(-f compose.real-llm.yml)
  profile=realLlm
  export TEST_LLM=real
fi
if [ "$profile" = partial ] && [ "${1:-}" = --failed ]; then
  [ $# -eq 1 ] || { echo "usage : npm run stack:verify:failed" >&2; exit 2; }
  if [ ! -s "$reports/rerun.txt" ]; then
    echo "==> Aucun scénario en échec au dernier passage ($reports/rerun.txt vide ou absent)"
    exit 0
  fi
  # Read before the run, which rewrites rerun.txt. Passed as arguments because cucumber-js 13 ignores an @rerun.txt
  # file with the partial profile, and the line filter of a ../ path: ../epics paths therefore become absolute.
  mapfile -t failed < <(sed -n 's#^\.\./epics/#/epics/#p' "$reports/rerun.txt")
  echo "==> Relance des scénarios en échec : ${#failed[@]} fichier(s) de scénarios"
  cucumber=(--profile partial "${failed[@]}")
elif [ "$profile" = partial ] && [ "${1:-}" = --slow ]; then
  [ $# -eq 1 ] || { echo "usage : npm run stack:verify:slow" >&2; exit 2; }
  cucumber=(--profile slow)
elif [ $# -gt 0 ] || [ "$profile" = realLlm ]; then
  with_path=false
  for arg in "$@"; do
    if [[ $arg != -* && $arg != */* && -d design/epics/$arg ]]; then
      cucumber+=("/epics/$arg")
      with_path=true
    else
      cucumber+=("$arg")
      [[ $arg == */* && $arg != -* ]] && with_path=true
    fi
  done
  $with_path || cucumber+=(/epics)
  cucumber=(--profile "$profile" "${cucumber[@]}")
fi

# npm ci is slow: skipped unless package.json or the lockfile changed. STACK_VERIFY_NPM_CI=1 forces it.
npm_ci() {
  local stamp=node_modules/.stack-verify-lock.sha256 sum
  sum=$(cat package.json package-lock.json | sha256sum | cut -d' ' -f1)
  if [ "${STACK_VERIFY_NPM_CI:-}" != 1 ] && [ "$(cat "$stamp" 2>/dev/null)" = "$sum" ]; then
    return
  fi
  echo "    npm ci : ${PWD#"$root"/}"
  npm ci --silent --no-audit --no-fund
  # A package without dependencies has no node_modules/ after npm ci, and the stamp lives there.
  mkdir -p node_modules
  echo "$sum" >"$stamp"
}
root=$PWD
if [ "$mode" != ci ]; then
  echo "==> Dépendances des outils et des packages TypeScript (npm ci si package.json ou le lockfile a changé)"
  npm_ci
  for lock in packages/*/package-lock.json; do
    [ -f "$lock" ] || continue
    (cd "$(dirname "$lock")" && npm_ci)
  done

  echo "==> Vérifications d'architecture et tests unitaires (npm run check)"
  npm run --silent check

  echo "==> Stockage de factory-api sur un PostgreSQL vide (npm run factory-api:db-test)"
  npm run --silent factory-api:db-test
fi
[ "$mode" = check ] && exit 0

if [ ! -f compose.yml ]; then
  echo "==> compose.yml absent : pas de pile à démarrer, scénarios Cucumber non joués"
  exit 0
fi

# down also takes the chat profile: a chat left by stack:up holds the agents network the runtime removes.
compose=(docker compose "${compose_files[@]}")
stop_stack() {
  local status=$?
  # On CI nobody can read a container once the stack is down: the logs of a failed run leave with the reports.
  if [ "$mode" = ci ] && [ $status -ne 0 ]; then
    mkdir -p "$reports"
    "${compose[@]}" --profile chat logs --no-color --timestamps >"$reports/stack.log" 2>&1 || true
  fi
  echo "==> Arrêt de la pile"
  "${compose[@]}" --profile chat down --remove-orphans >/dev/null 2>&1
  scripts/agent-runtime.sh down
}
trap stop_stack EXIT

echo "==> Démarrage d'une pile neuve"
# A stack:up left running holds real published agents.
scripts/remove-published-agents.sh
"${compose[@]}" --profile chat down --remove-orphans >/dev/null 2>&1 || true
# No published agent runs here: the agent deployer is a mock.
scripts/agent-runtime.sh network
# factory-api and the assistant take their binary from this image; Compose does not build it.
npm run --silent docker-agent:build
"${compose[@]}" up -d --build --quiet-pull --wait
scripts/agent-runtime.sh apply
# Created by the host user: a folder Docker creates for the bind mount belongs to root, and the runner cannot write it.
mkdir -p "$reports"

if [ "$mode" = ci ]; then
  # On CI the host user is not the runners' user: the report folders must be writable by both.
  mkdir -p "$reports" packages/factory-ui/playwright-report
  chmod a+rwx "$reports" packages/factory-ui/playwright-report
  # Every run is played to the end, even after a failure: each report must say where it stands.
  status=0
  echo "==> Scénarios (Cucumber) : passage complet, puis @slow"
  "${compose[@]}" run --rm --build --no-deps test-agent || status=1
  "${compose[@]}" run --rm --no-deps test-agent --profile slow || status=1
  echo "==> Preuves navigateur (@e2e)"
  "${compose[@]}" run --rm --build --no-deps factory-ui-e2e || status=1
  exit $status
fi

echo "==> Scénarios (Cucumber)"
"${compose[@]}" run --rm --build --no-deps test-agent "${cucumber[@]}"
if [ ${#cucumber[@]} -eq 0 ]; then
  echo "==> Rapport : $reports/cucumber.html (scénarios @slow : npm run stack:verify:slow)"
elif [ "${cucumber[1]}" = slow ]; then
  echo "==> Rapport des scénarios @slow : $reports/slow/cucumber.html"
elif [ "${cucumber[1]}" = realLlm ]; then
  echo "==> Rapport du passage contre le vrai LLM : $reports/real-llm/cucumber.html"
else
  echo "==> Rapport du passage ciblé : $reports/partial/cucumber.html (spec:status garde le dernier passage complet)"
fi
