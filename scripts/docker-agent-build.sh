#!/usr/bin/env bash
# Usage: scripts/docker-agent-build.sh
# Builds the Docker Agent image the assistant, the published agents and factory-api take their binary from, at the
# pinned commit of la-fabrique's fork: its AG-UI server is not in a Docker release yet. Built once per commit, then
# reused from the local image store.
set -euo pipefail
repository=https://github.com/la-fabrique/docker-agent.git
commit=011dba11d35e98c3c9f077be091c32d929ba114a
image=ai-build-docker-agent:dev

built=$(docker image inspect --format '{{ index .Config.Labels "ai-build.docker-agent.commit" }}' "$image" 2>/dev/null || true)
[ "$built" = "$commit" ] && exit 0
echo "==> Docker Agent ${commit:0:12} (construit une seule fois par commit)"
docker build --quiet --build-arg GIT_COMMIT="$commit" --build-arg GIT_TAG="main-${commit:0:12}" \
  --label "ai-build.docker-agent.commit=$commit" -t "$image" "$repository#$commit" >/dev/null
