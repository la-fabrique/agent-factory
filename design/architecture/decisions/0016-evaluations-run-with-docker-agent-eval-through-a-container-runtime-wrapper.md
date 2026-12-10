---
status: accepted
date: 2026-12-09
elements: [dockerAgentCli, dockerProxy, dockerEngine, llm, workspaceVolume]
supersedes: "0014"
superseded-by: null
---
# 0016. Evaluations run with Docker Agent's `eval`, through a container runtime wrapper

## Context

[ADR 14](0014-evaluations-run-with-docker-agent-eval-as-is.md) ran `docker agent eval` as is. Its code, at the pinned
commit, shows that this cannot work from the factory: it bind-mounts the agent's folder by its path in the factory's
container, which does not exist on the Docker host, and starts each case on the default network, where the evaluated
agent reaches neither the LLM nor the validated MCP servers. It runs every container through the `docker` CLI, an
executable chosen with `--container-runtime`, and starts each case with `--privileged`.

## Options considered

- **A wrapper as container runtime**: `eval` stays native; a short script rewrites its `docker run`. But the script
  depends on the arguments `eval` passes, to check again at each Docker Agent upgrade.
- **A patch in our fork** (network, volume mount, hardening): cleaner for Docker Agent; but Go to carry until upstream
  takes it.
- **The definitions at the same path on the host as in the factory**: fixes the mount only, not the network, and ties
  the factory to the host's disk.

## Decision

A wrapper as container runtime. The factory runs `docker agent eval` on the agent's last definition when the assistant
asks it, with the binary of our fork's image (`--agent-image`), a judge reached through the company's LLM
(`--judge-model`) and a wrapper as `--container-runtime`. The wrapper passes everything to the `docker` CLI, except
that each case's container:

- mounts the agent's folder of the definitions volume (volume subpath, read-only) instead of the host path;
- joins the runtime's agents network, as a published agent;
- gets the published agents' hardening (no capability, read-only, no new privileges) instead of `--privileged`.

The factory reaches the Docker API through a Docker proxy of its own, which also allows image builds. It reads the
JSON report to tell which examples pass, never the exit code.

## Consequences

- An evaluated agent is as isolated as a published one and reaches the same LLM and MCP servers.
- A flaw in the factory can build images and create containers through its Docker proxy, as the agent registry can.
- Each Docker Agent upgrade checks that the wrapper still recognises the `docker run` of `eval`.
- Which LLM keys the evaluated agent and the judge use is open ([P14](../README.md#open-points)).
