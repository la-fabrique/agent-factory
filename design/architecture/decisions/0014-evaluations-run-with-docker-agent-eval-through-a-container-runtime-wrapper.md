---
status: superseded
date: 2026-12-09
elements: [dockerAgentCli, factoryDockerProxy, dockerEngine, llm, workspaceVolume]
supersedes: null
superseded-by: "0024"
---
# 0014. Evaluations run with Docker Agent's `eval`, through a container runtime wrapper

## Context

Paul has his agent evaluated on his examples, through the assistant: each example is a question and what the answer
must say. Docker Agent evaluates natively (`docker agent eval`): a case is a recorded session plus criteria a judge
LLM checks, the agent uses its real tools, and the report is a JSON file. Failed cases still exit with 0.

At the pinned commit, `eval` only runs as a CLI and has no sandbox option. It runs every container through the
`docker` CLI, an executable chosen with `--container-runtime`, from an image it builds (alpine plus the
`/docker-agent` binary taken from `--agent-image`). Run as is from the factory, it cannot work: it bind-mounts the
agent's folder by its path in the factory's container, which does not exist on the Docker host, and starts each case
with `--privileged` on the default network, where the evaluated agent reaches neither the LLM nor the company tools.

## Options considered

- **Native, as is**: no evaluation code of our own; but the mount fails from the factory, and each case would run in
  a privileged container, far from the hardened one of the published agents.
- **Native, with a wrapper as container runtime**: `eval` stays native; a short script rewrites its `docker run`. But
  the script depends on the arguments `eval` passes, to check again at each Docker Agent upgrade.
- **Native, with a patch in our fork** (network, volume mount, hardening): cleaner for Docker Agent; but Go to carry
  until upstream takes it.
- **The definitions at the same path on the host as in the factory**: fixes the mount only, not the network, and ties
  the factory to the host's disk.
- **Made by the factory**: reuses the published agent's hardened container and an LLM judge written in TypeScript;
  but rewrites what Docker Agent already does, against "native capabilities first".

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

- An evaluated agent is as isolated as a published one and reaches the same LLM and company tools.
- A flaw in the factory can build images and create containers through its Docker proxy
  ([R6](../README.md#accepted-risks)).
- Each Docker Agent upgrade checks that the wrapper still recognises the `docker run` of `eval`.
- Comparing two versions of an agent with `--baseline` stays possible without changing what Paul sees.
- The evaluated agent and the judge use one fixed LLM key ([ADR 16](0016-one-fixed-llm-key-for-evaluations.md)).
