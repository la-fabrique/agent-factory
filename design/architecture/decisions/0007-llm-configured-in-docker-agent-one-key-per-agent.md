---
status: accepted
date: 2026-12-03
elements: [assistant, producedAgent, agentDeployer, llm, llmKeyRegistry]
supersedes: null
superseded-by: null
---
# 0007. LLM configured in Docker Agent, one LLM key per published agent

## Context

The company chooses its LLM, reached through an Anthropic- or OpenAI-compatible API. Docker Agent sets the provider,
model and `base_url` in the definition. A key shared by all agents could not be revoked for one agent, nor limited to
the models of its definition. The company's LLM accepts only the keys its LLM key registry knows.

## Options considered

- **A proxy of our own between agents and LLM**: central control, but one more component, and Docker Agent can
  already set the path to the LLM.
- **One key for every agent**: simple, but no per-agent revocation or model limit.
- **One key per published agent, declared in the LLM key registry**: revocable, limited to the agent's models.

## Decision

The path to the LLM is set in Docker Agent's native model configuration; the factory fills in the `base_url`.

On each deployment, the agent deployer ([ADR 17](0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md)) draws a
key, declares only its hash in the LLM key registry with the agent's name and the models of its definition, and gives
the key to the container. Once the new container answers,
the agent's previous keys are revoked; removing the agent revokes its key.

```
agent deployer ──declare hash, support-rh, [claude-sonnet-4-0]──▶ LLM key registry
support-rh ──<key>──▶ LLM ──key declared, model allowed?──▶ LLM key registry
```

## Consequences

- A leaked key gives only the models of one agent, and is revoked with it.
- A global gateway (`--models-gateway`) might replace the per-model `base_url` ([P1](../README.md#open-points)).
