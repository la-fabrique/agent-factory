---
status: superseded
date: 2026-12-03
elements: [agentPublication, registryApi, registryDb, dockerProxy, dockerEngine, imageRegistry, producedAgent]
supersedes: null
superseded-by: "0019"
---
# 0006. Publication through the agent registry, on a Docker runtime

## Context

Publishing runs a ready agent and offers it in the chat. The company's agent registry already lists the agents the
chat offers. agentregistry deploys an `Agent` through a `Deployment` on a `Runtime`, and is extended in Go with a
Docker runtime. Whoever starts containers holds the Docker API, which is as good as root on the host.

## Options considered

- **The factory starts the containers and declares a route**: few parts, but the factory holds the Docker API and
  keeps the registry in sync by hand.
- **The factory declares the agent, the registry deploys it**: one place knows what runs, and the factory has no
  Docker access.
- **Kubernetes (agentregistry's kagent runtime)**: stronger isolation and scaling, but a cluster to run for a few
  dozen agents ([H1](../README.md#hypotheses-to-confirm)).

## Decision

The factory applies, one document per call, an `Agent` (the produced-agent image, its AG-UI endpoint, its MCP
servers) and its `Deployment` on the registry's Docker runtime, then waits until the deployment is ready.

The registry's Docker runtime, through a proxy that opens only the Docker API's container and image endpoints:

1. pulls the image when it is missing, from the image registry, at the tag the factory pins;
2. starts one hardened container per agent ([ADR 7](0007-native-tools-in-hardened-container.md)), with the agent's
   definition folder mounted read-only and nothing else from the volume;
3. gives it its token and its LLM key ([ADR 8](0008-the-chat-reaches-each-agent-with-its-token.md),
   [ADR 9](0009-llm-configured-in-docker-agent-one-key-per-agent.md));
4. on republication, replaces the container; on failure, the factory removes the deployment and gives the reason.

```
factory-api ──apply Agent + Deployment support-rh──▶ agent registry ──▶ registry db
agent registry ──containers, images──▶ docker-proxy ──▶ Docker ──pull──▶ image registry
Docker ──runs──▶ support-rh (reads support-rh/ read-only)
```

## Consequences

- The factory has no Docker access; only the registry's runtime has, through the proxy
  ([R4](../README.md#accepted-risks)).
- An agent the registry runs is published, whoever declared it.
- A private image registry needs credentials on the runtime side ([P10](../README.md#open-points)).
