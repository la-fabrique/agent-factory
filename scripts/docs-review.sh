#!/usr/bin/env bash
# Usage: scripts/docs-review.sh
# Reviews one unit of the documentation with the agent of .github/agents/docs-reviewer.yaml and prints the issues
# it would file. Nothing is filed from here: the agent runs in a container without the GitHub CLI and without a
# GitHub token, on a read-only copy of the repository. Only its state (.github/agents/.cache/) is written.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] && set -a && . ./.env && set +a
: "${ANTHROPIC_API_KEY:?to set in .env (not versioned)}"

mkdir -p .github/agents/.cache

# The image's own user cannot write in a directory of the host: the review runs as the caller, with a home of its own.
docker run --rm --user "$(id -u):$(id -g)" \
  -e ANTHROPIC_API_KEY -e HOME=/tmp -e TELEMETRY_ENABLED=false \
  -v "$PWD:/work:ro" -v "$PWD/.github/agents/.cache:/work/.github/agents/.cache" \
  docker/docker-agent:1.174.0 run --exec --safety restricted .github/agents/docs-reviewer.yaml \
  "DRY RUN: review one unit of the documentation as described in your instructions."
