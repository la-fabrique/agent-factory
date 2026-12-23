#!/usr/bin/env bash
# Usage: scripts/agent-runtime.sh network | up | apply | down
#   network  creates only the network the assistant and the chat meet on: enough for the scenarios, which run no
#          published agent.
#   up     starts the runtime of the published agents (compose.runtime.yml), before the platform: it creates the
#          networks the platform joins.
#   apply  declares the development company tools and the assistant, with the External runtime the agent deployer also
#          declares the published agents on, to the agent registry, once the platform is up.
#   down   stops the runtime, after the platform and its published agents: they hold its networks.
set -euo pipefail
cd "$(dirname "$0")/.."
platform=$(docker compose config --format json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).name))')
runtime=(docker compose -p "$platform-runtime" -f compose.runtime.yml)
agents="$platform-runtime_agents"

# The host port a platform service is published on, as Compose resolves it: from the shell, then .env, then the
# default. Read from Compose itself, so that a port moved in .env is followed here too.
published_port() {
  docker compose -f compose.yml -f compose.dev.yml config --format json |
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).services[process.argv[1]].ports[0].published))' "$1"
}

# A token of the development realm for the agent registry, from the form fields of the grant.
registry_token() {
  curl -fsS "http://localhost:$keycloak_port/realms/agents/protocol/openid-connect/token" -d scope=agent-registry "$@" |
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).access_token))'
}

# Declares the assistant as the company's pipelines do: with the service account of the agent-publisher client, the
# only role the registry lets change an agent.
publisher_token() {
  registry_token -d grant_type=client_credentials -d client_id=agent-publisher -d client_secret=agent-publisher-dev-secret
}

# Prepares the company tools as the IT does: Jean signs in, and his resource-admin role lets him change them.
it_token() {
  registry_token -d grant_type=password -d client_id=company-tools-cli -d username=jean -d password=jean
}

# The registry answers 200 even when it refuses a document: the refusal is in its results.
apply() {
  local response
  response=$(curl -fsS -H 'content-type: application/yaml' -H "authorization: Bearer $token" --data-binary @- \
    "http://localhost:$registry_port/v0/apply")
  if grep -q '"status":"failed"' <<<"$response"; then
    echo "agent registry refused: $response" >&2
    return 1
  fi
}

agents_network() {
  docker network inspect "$agents" >/dev/null 2>&1 || docker network create "$agents" >/dev/null
}

case "${1:-}" in
network)
  agents_network
  ;;
up)
  agents_network
  "${runtime[@]}" up -d --wait --quiet-pull
  ;;
down)
  "${runtime[@]}" down --remove-orphans >/dev/null 2>&1
  docker network rm "$agents" >/dev/null 2>&1 || true
  ;;
apply)
  keycloak_port=$(published_port keycloak)
  registry_port=$(published_port agent-registry)
  token=$(it_token)
  # The MCP servers the IT has prepared for the HR team, as it would declare them: the toolset is the one the
  # assistant copies into a definition. Their hosts resolve to nothing that serves MCP.
  for server in rh-documents:"Documents RH":"Les accords et le règlement RH" calendrier-equipe:"Calendrier d'équipe":"Les absences de l'équipe"; do
    IFS=: read -r name title description <<<"$server"
    apply <<YAML
apiVersion: ar.dev/v1alpha1
kind: CompanyTool
metadata:
  name: $name
  annotations:
    la-fabrique.github.io/groups: human-resources
spec:
  title: "$title"
  description: "$description"
  toolset:
    type: mcp
    allow_private_ips: true
    remote:
      url: http://$name.dev.internal/mcp
      transport_type: streamable
YAML
  done
  token=$(publisher_token)
  # One document per call: the registry applies only the first one of a multi-document body.
  awk -v RS='\n---\n' -v ORS='\0' 1 packages/factory-builder-agent/agent-registry.yaml |
    while IFS= read -r -d '' document; do apply <<<"$document"; done
  ;;
*)
  echo "usage: $0 network | up | apply | down" >&2
  exit 2
  ;;
esac
