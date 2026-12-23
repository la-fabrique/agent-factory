#!/usr/bin/env bash
# Usage: scripts/produced-agent-check.sh
# Builds the published agents' image and starts one agent on it as the agent deployer does, until it is healthy. The
# scenarios run no published agent: only this check sees an image that no longer builds or serves.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run --silent produced-agent:build

container=
cleanup() {
  [ -z "$container" ] || docker rm --force --volumes "$container" >/dev/null
}
trap cleanup EXIT

# The key is never used: no message is sent to the agent.
container=$(docker run --detach --read-only --cap-drop ALL --security-opt no-new-privileges:true \
  --tmpfs /data:uid=1000,gid=1000 --tmpfs /work:uid=1000,gid=1000 --tmpfs /tmp \
  --volume "$PWD/packages/produced-agent/check:/definitions:ro" \
  --env AGENT_NAME=check --env AGUI_TOKEN=check --env ANTHROPIC_API_KEY=unused \
  ai-build-produced-agent:dev)

for _ in $(seq 60); do
  state=$(docker inspect --format '{{ .State.Status }} {{ .State.Health.Status }}' "$container")
  case $state in
  "running healthy") echo "==> The published agents' image serves an agent"; exit 0 ;;
  "running starting") sleep 1 ;;
  *) break ;;
  esac
done
echo "The published agents' image does not serve an agent ($state):" >&2
docker logs "$container" >&2
exit 1
