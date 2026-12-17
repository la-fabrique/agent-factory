---
status: accepted
date: 2026-12-12
elements: [evaluatorRunner, evaluatedAgent, llm]
supersedes: "0016"
superseded-by: null
---
# 0025. One fixed LLM key for evaluations, held by the agent evaluator

## Context

[ADR 16](0016-one-fixed-llm-key-for-evaluations.md) gave the factory one fixed evaluation key: the factory ran Docker
Agent's eval and the judge itself. Since
[ADR 24](0024-an-agent-evaluator-evaluates-an-agent-behind-its-own-contract.md), a dedicated agent evaluator runs the
agent under evaluation and has its answers judged; the factory only asks for an evaluation and reads its result. Only
a published agent gets an LLM key of its own, drawn at deployment and limited to the models of its definition
([ADR 9](0009-llm-configured-in-docker-agent-one-key-per-agent.md)).

## Options considered

- **One fixed evaluation key held by the evaluator**: the factory holds no LLM key at all; but the key is not limited
  to the models of the evaluated agent, and that agent can read it with its `shell` tool while it runs.
- **One key per evaluation, drawn by the evaluator**: limited to the agent's and the judge's models, revoked at the
  end; but the evaluator becomes a client of the LLM key registry's management API, which has no authentication
  ([P5](../README.md#open-points)).
- **Mixed**: the judge on a fixed key, the evaluated agent on a key per evaluation; the same cost as the previous
  option for the agent.

## Decision

One fixed evaluation key held by the agent evaluator. The evaluator gives it, with the LLM's address, to each
example's container and uses it for the judge. The factory holds no LLM key and never calls the LLM.

## Consequences

- No call from the evaluator to the LLM key registry.
- An evaluated agent can read the key and use it beyond its own models until the key is changed.
- Moving to a key per evaluation stays an evaluator's change, unseen by the factory and by Paul.
- The model shows the evaluator, not the factory, calling the LLM to judge, and the evaluated agent calling the LLM.
