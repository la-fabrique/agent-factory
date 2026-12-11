---
status: accepted
date: 2026-12-10
elements: [agentDeployer, deployerApi, agentPublication, registryApi, dockerProxy, dockerEngine, imageRegistry, producedAgent, vault, llmKeyRegistry]
supersedes: null
superseded-by: null
---
# 0006. Published agents run through an agent deployer, one per runtime

## Context

Publishing runs a ready agent and offers it in the chat. The company's agent registry lists the agents the chat
offers. Whoever starts containers holds the Docker API, which is as good as root on the host. Companies will run the
platform on several runtimes: Docker containers, Docker Sandboxes micro-VMs, Kubernetes. A company chooses one
runtime for its installation and runs only on it. Running an agent mixes runtime-neutral work (agent token, LLM key,
revisions) with what belongs to one runtime (volume, subpath, tmpfs, environment).

## Options considered

- **The factory runs the agents, through a runtime port**: one service, but the factory holds the runtime's
  credentials; building and running are not apart.
- **The registry runs them, one adapter per runtime** (agentregistry deploys an `Agent` through a `Deployment` on a
  `Runtime`): one place knows what runs, but every runtime is Go in our fork, the factory writes runtime details into
  each deployment, and the catalog the chat reads also holds the runtime's credentials.
- **A deployer per runtime, behind a contract**: one more service; the runtime changes by installing another
  deployer, and the factory knows only the contract.
- **Kubernetes as the only runtime**: standard tools, but neither micro-VMs through Docker Sandboxes nor plain
  containers, and a cluster for a few dozen agents ([H1](../README.md#hypotheses-to-confirm)).

## Decision

An agent deployer, apart from the factory and the registry, runs the published agents. The factory calls it through
an OpenAPI contract ([agent-deployer.openapi.yaml](../contracts/agent-deployer.openapi.yaml)) that every deployer
serves: names and references only, no secret value, no path, no runtime detail. Changing the runtime is installing
another deployer; the first one runs Docker containers.

The deployer:

1. reads the agent's request (`PUT /agents/{name}`, idempotent per revision) and starts the agent its way;
2. declares the agent in the registry on its `External` runtime, with the address it answers at and its groups, and
   keeps that declaration true: ready, down, removed;
3. tells, once per installation, which guarantees it keeps (secret outside the agent, limited egress); the factory
   refuses an agent whose required guarantees are missing.

As run-side work kept out of the factory, the deployer draws the agent's token and LLM key, writes the token to the
vault and declares the key's hash ([ADR 9](0009-llm-configured-in-docker-agent-one-key-per-agent.md),
[ADR 8](0008-the-agent-registry-requires-a-keycloak-token.md)).

The Docker deployer, through a proxy that opens only the Docker API's container and image endpoints:

1. pulls the produced agent's image when it is missing, from the image registry, at the pinned tag;
2. starts one hardened container per agent ([ADR 7](0007-native-tools-in-hardened-container.md)), with the agent's
   workspace read-only and nothing else from the volume;
3. on republication, replaces the container.

```
factory-api ──PUT /agents/support-rh (contract)──▶ agent deployer ──▶ runtime: support-rh
agent deployer ──token──▶ vault        agent deployer ──key hash──▶ LLM key registry
agent deployer ──"support-rh answers at <address>"──▶ agent registry ◀──reads── chat
Docker deployer ──containers, images──▶ docker-proxy ──▶ Docker ──pull──▶ image registry
```

## Consequences

- The factory has no runtime access for publication; only the deployer has
  ([R4](../README.md#accepted-risks)).
- The registry is a catalog: it runs nothing. An agent declared there is published, whoever declared it.
- The deployer gets a Keycloak token with the `agent-publisher` role to write the registry; the factory keeps a
  registry token to read it and to request company tools.
- The agent's workspace travels as one package by reference; until that package exists, the Docker deployer reads it
  from the workspaces volume ([H3](../README.md#hypotheses-to-confirm)).
- The registry's catalog is the list of published agents: when the company replaces its deployer, the factory reads
  the agents it published there and sends each one again to the new deployer. No other record to keep.
- Evaluations start their containers from the factory
  ([ADR 14](0014-evaluations-run-with-docker-agent-eval-through-a-container-runtime-wrapper.md)): moving them to the
  contract's `POST /runs`, provisional, is a later decision; until then the installation works on Docker only.
- Deployers are written in Go ([ADR 18](0018-agent-deployers-are-written-in-go.md)).
- A private image registry needs credentials on the deployer's side ([P10](../README.md#open-points)).
- The model shows the Agent Deployer system and the publication calling it.
