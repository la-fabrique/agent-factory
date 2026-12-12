---
status: superseded
date: 2026-12-09
elements: [dockerAgentCli, llm]
supersedes: null
superseded-by: "0025"
---
# 0016. One fixed LLM key for evaluations

## Context

An evaluation runs Paul's agent before it is published, and a judge LLM checks each answer
([ADR 14](0014-evaluations-run-with-docker-agent-eval-through-a-container-runtime-wrapper.md)). Only a published agent
gets an LLM key: the agent registry's runtime draws it at deployment, limited to the models of its definition
([ADR 9](0009-llm-configured-in-docker-agent-one-key-per-agent.md)). The judge runs inside the factory.

## Options considered

- **One fixed evaluation key given to the factory**: simple, like the assistant's own key; but not limited to the
  models of the evaluated agent, and that agent can read it with its `shell` tool while it runs.
- **One key per evaluation, drawn by the factory**: limited to the agent's and the judge's models, revoked at the end;
  but the factory becomes a client of the LLM key registry's management API, which has no authentication
  ([P5](../README.md#open-points)).
- **Mixed**: the judge on a fixed key, the evaluated agent on a key per evaluation; the same cost as the previous
  option for the agent.

## Decision

One fixed evaluation key given to the factory. The factory hands it, with the LLM's address, to each evaluation case
and uses it for the judge.

## Consequences

- No call from the factory to the LLM key registry.
- An evaluated agent can read the key and use it beyond its own models until the key is changed.
- Moving to a key per evaluation stays possible without changing what Paul sees.
