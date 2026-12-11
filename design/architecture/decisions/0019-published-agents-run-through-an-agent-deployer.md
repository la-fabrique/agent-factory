---
status: accepted
date: 2026-12-10
elements: [agentDeployer, deployerApi, agentPublication, registryApi, dockerProxy, producedAgent, vault, llmKeyRegistry]
supersedes: "0006"
superseded-by: null
---
# 0019. Published agents run through an agent deployer, one per runtime

## Context

[ADR 6](0006-publication-through-the-agent-registry.md) had the agent registry run the published agents, with a
Docker runtime in our fork. The factory wrote Docker details into each deployment (volume, subpath, tmpfs,
environment), and the registry's Docker code mixed runtime-neutral work (agent token, LLM key, revisions) with
containers. Companies will run the platform on other runtimes: Docker Sandboxes micro-VMs, Kubernetes. A company
chooses one runtime for its installation and runs only on it.

## Options considered

- **The factory runs the agents, through a runtime port**: one service, but the factory holds the runtime's
  credentials; building and running are no longer apart.
- **The registry runs them, one adapter per runtime** (ADR 6 extended): exists, but every runtime is Go in our fork,
  and the catalog the chat reads also holds the runtime's credentials.
- **A deployer per runtime, behind a contract**: one more service; the runtime changes by installing another
  deployer, and the factory knows only the contract.
- **Kubernetes as the only runtime**: standard tools, but neither micro-VMs through Docker Sandboxes nor plain
  containers, and a cluster for a few dozen agents ([H1](../README.md#hypotheses-to-confirm)).

## Decision

An agent deployer, apart from the factory and the registry, runs the published agents. The factory calls it through
an OpenAPI contract ([agent-deployer.openapi.yaml](../contracts/agent-deployer.openapi.yaml)) that every deployer
serves: names and references only, no secret value, no path, no runtime detail. Changing the runtime is installing
another deployer; the first one runs Docker containers, as today.

The deployer:

1. reads the agent's request (`PUT /agents/{name}`, idempotent per revision) and starts the agent its way;
2. declares the agent in the registry on its `External` runtime, with the address it answers at and its groups, and
   keeps that declaration true: ready, down, removed;
3. tells, once per installation, which guarantees it keeps (secret outside the agent, limited egress); the factory
   refuses an agent whose required guarantees are missing.

Assumed, as run-side work kept out of the factory: the deployer also draws the agent's token and LLM key, writes the
token to the vault and declares the key's hash ([ADR 9](0009-llm-configured-in-docker-agent-one-key-per-agent.md),
[ADR 15](0015-the-agent-registry-requires-a-keycloak-token.md)).

```
factory-api ──PUT /agents/support-rh (contract)──▶ agent deployer ──▶ runtime: support-rh
agent deployer ──token──▶ vault        agent deployer ──key hash──▶ LLM key registry
agent deployer ──"support-rh answers at <address>"──▶ agent registry ◀──reads── chat
```

## Consequences

- The factory has no runtime access for publication; only the deployer has
  ([R4](../README.md#accepted-risks)).
- The registry is a catalog: its Docker runtime goes away once the Docker deployer runs.
- The deployer gets a Keycloak token with the `agent-publisher` role to write the registry; the factory keeps a
  registry token only to read and request MCP servers.
- In ADR 9 and ADR 15, what "the registry's runtime" does (draw the key, draw the token) is now the deployer's.
- The agent's workspace travels as one package by reference, not as a mounted volume
  ([H3](../README.md#hypotheses-to-confirm)).
- The registry's catalog is the list of published agents: when the company replaces its deployer, the factory reads
  the agents it published there and sends each one again to the new deployer. No other record to keep.
- Evaluations still start their containers from the factory
  ([ADR 16](0016-evaluations-run-with-docker-agent-eval-through-a-container-runtime-wrapper.md)): they move to the
  contract's `POST /runs`, provisional, in a later decision; until then the installation works on Docker only.
- The first deployer's language is open ([P17](../README.md#open-points)).
- The model shows the Agent Deployer system and the publication calling it instead of the registry.
