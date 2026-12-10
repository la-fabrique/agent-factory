#!/usr/bin/env bash
# Usage: scripts/agent-runtime.sh up | apply | down
#   up     starts the runtime of the published agents (compose.runtime.yml), before the platform: it creates the
#          networks the platform joins.
#   apply  declares this runtime, the development MCP servers and the assistant to the agent registry, once the
#          platform is up.
#   down   stops the runtime, after the platform and its published agents: they hold its networks.
set -euo pipefail
cd "$(dirname "$0")/.."
platform=$(docker compose config --format json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).name))')
runtime=(docker compose -p "$platform-runtime" -f compose.runtime.yml)
agents="$platform-runtime_agents"

# Declares as the company's pipelines do: with the service account of the development realm's agent-publisher client,
# the only role the registry lets change it.
publisher_token() {
  curl -fsS "http://localhost:8180/realms/agents/protocol/openid-connect/token" \
    -d grant_type=client_credentials -d client_id=agent-publisher -d client_secret=agent-publisher-dev-secret \
    -d scope=agent-registry | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).access_token))'
}

# The registry answers 200 even when it refuses a document: the refusal is in its results.
apply() {
  local response
  response=$(curl -fsS -H 'content-type: application/yaml' -H "authorization: Bearer $token" --data-binary @- \
    "http://localhost:${AGENT_REGISTRY_PORT:-12122}/v0/apply")
  if grep -q '"status":"failed"' <<<"$response"; then
    echo "agent registry refused: $response" >&2
    return 1
  fi
}

case "${1:-}" in
up)
  docker network inspect "$agents" >/dev/null 2>&1 || docker network create "$agents" >/dev/null
  "${runtime[@]}" up -d --wait --quiet-pull
  ;;
down)
  "${runtime[@]}" down --remove-orphans >/dev/null 2>&1
  docker network rm "$agents" >/dev/null 2>&1 || true
  ;;
apply)
  token=$(publisher_token)
  # project labels the agents' containers: scripts/remove-published-agents.sh removes them by this label.
  apply <<YAML
apiVersion: ar.dev/v1alpha1
kind: Runtime
metadata:
  name: docker
spec:
  type: Docker
  config:
    apiUrl: http://agent-docker-proxy:2375
    network: $agents
    project: $platform
YAML
  # The MCP servers the company has validated, as it would declare them. Their hosts resolve to nothing that serves MCP.
  for server in rh-documents:"Documents RH" calendrier-equipe:"Calendrier d'équipe"; do
    apply <<YAML
apiVersion: ar.dev/v1alpha1
kind: MCPServer
metadata:
  name: ${server%%:*}
spec:
  title: "${server#*:}"
  remote:
    type: streamable-http
    url: http://${server%%:*}.dev.internal/mcp
YAML
  done
  # One document per call: the registry applies only the first one of a multi-document body.
  awk -v RS='\n---\n' -v ORS='\0' 1 packages/builder-assistant/agent-registry.yaml |
    while IFS= read -r -d '' document; do apply <<<"$document"; done
  ;;
*)
  echo "usage: $0 up | apply | down" >&2
  exit 2
  ;;
esac
