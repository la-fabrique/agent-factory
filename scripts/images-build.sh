#!/usr/bin/env bash
# Usage: scripts/images-build.sh [--push] [<repository> [<tag>...]]
# Builds the product's images, factory-api, factory-ui and factory-builder-agent, as <repository>/<name>:<tag> for each
# tag (ghcr.io/la-fabrique/agent-factory and local by default), then pushes them with --push. Plain docker build, not a
# buildx container builder: factory-api and factory-builder-agent start from the Docker Agent image of the local store,
# which no registry holds.
set -euo pipefail
push=false
if [ "${1:-}" = "--push" ]; then push=true; shift; fi
repository=${1:-ghcr.io/la-fabrique/agent-factory}
shift || true
tags=("$@")
[ ${#tags[@]} -gt 0 ] || tags=(local)
root=$(cd "$(dirname "$0")/.." && pwd)
revision=$(git -C "$root" rev-parse HEAD)

"$root/scripts/docker-agent-build.sh"

for name in factory-api factory-ui factory-builder-agent; do
  echo "==> $name"
  args=()
  for tag in "${tags[@]}"; do args+=(-t "$repository/$name:$tag"); done
  # The source label links the package to the repository on GHCR.
  docker build --quiet "${args[@]}" \
    --label "org.opencontainers.image.source=https://github.com/la-fabrique/agent-factory" \
    --label "org.opencontainers.image.revision=$revision" \
    --label "org.opencontainers.image.version=${tags[0]}" \
    --label "org.opencontainers.image.licenses=Apache-2.0" \
    "$root/packages/$name" >/dev/null
  if $push; then
    for tag in "${tags[@]}"; do docker push --quiet "$repository/$name:$tag"; done
  fi
done
