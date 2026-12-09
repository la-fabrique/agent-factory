---
status: superseded
date: 2026-12-09
elements: [dockerAgentCli, dockerProxy, dockerEngine, llm]
supersedes: null
superseded-by: "0016"
---
# 0014. Evaluations run with Docker Agent's `eval`, as is

## Context

Paul has his agent evaluated on his examples, through the assistant: each example is a question and what the answer
must say. Docker Agent evaluates natively (`docker agent eval`): a case is a recorded session plus criteria a judge LLM
checks, the agent uses its real tools, and the report is a JSON file. At the pinned commit, it only runs as a CLI. It
starts each case with `docker run --privileged` on the default network, from an image it builds (alpine plus the
`/docker-agent` binary taken from `--agent-image`). Failed cases still exit with 0. It has no sandbox option.

## Options considered

- **Native, as is**: no evaluation code of our own, and later `--baseline` to compare versions; but each case runs in
  a privileged container, far from the hardened one of the published agents.
- **Native, hardened by a patch in our fork**: keeps the native evaluation, with no capability and the runtime
  network; but a Go patch to carry until upstream takes it.
- **Made by the factory**: reuses the published agent's hardened container and an LLM judge written in TypeScript;
  but rewrites what Docker Agent already does, against "native capabilities first".

## Decision

Native, as is, for now. The factory runs `docker agent eval` on the agent's last definition when the assistant asks
it, with the binary of our fork's image (`--agent-image`) and a judge reached through the company's LLM
(`--judge-model`). The factory reads the JSON report to tell which examples pass, never the exit code.

## Consequences

- Each case runs in a privileged container, less isolated than the published agents' hardened containers
  ([R5](../README.md#accepted-risks), [ADR 7](0007-native-tools-in-hardened-container.md)).
- The factory reaches the Docker API to build images and run containers, as the agent registry already does through
  `docker-proxy` ([R4](../README.md#accepted-risks)).
- Hardening the evaluation containers in our fork, or moving to Docker Sandboxes, stays possible without changing what
  Paul sees.
- Which LLM keys the evaluated agent and the judge use is open ([P14](../README.md#open-points)).
- On the default network, the evaluated agent may not reach the validated MCP servers ([P15](../README.md#open-points)).
- Where the factory keeps each agent's examples and reports is open ([P7](../README.md#open-points)).
