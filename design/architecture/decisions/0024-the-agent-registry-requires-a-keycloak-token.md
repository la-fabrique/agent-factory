---
status: accepted
date: 2026-12-10
elements: [registryApi, agentChat, keycloak, factoryApi, vault, aguiAgent]
supersedes: "0008"
superseded-by: null
---
# 0024. The agent registry requires a Keycloak token and offers each agent to its groups

## Context

[ADR 8](0008-the-chat-reaches-each-agent-with-its-token.md) left the registry's management API without
authentication ([P5](../README.md#open-points)): the chat offered every agent to everyone, and anyone on the network
could declare or delete one. Agent Chat 0.1.0-rc.4 now calls the registry with a Keycloak token of the person, and
offers an agent only to the members of the groups in its `la-fabrique.github.io/groups` annotation. The chat still
reaches each agent directly, with the agent's token from the vault, as ADR 8 decided.

## Options considered

- **Keep the registry open, filter in the chat**: no change in the registry, but any caller still sees, declares and
  deletes every agent.
- **The registry checks a Keycloak token on every call and filters by group**: one rule, wherever the call comes
  from; the factory and every script need a token.
- **For the factory: the person's token, passed through the assistant**: the registry would know who publishes, but
  the assistant's MCP calls carry no person's token today.
- **For the factory: a Keycloak client of its own with the publisher role**: works for every factory call; the
  registry does not know which person published.

## Decision

The registry checks a Keycloak token on every call (issuer `AGENT_REGISTRY_OIDC_ISSUER`, audience
`agent-registry`). It lists an `Agent` or a `Deployment` only to the members of the groups of its
`la-fabrique.github.io/groups` annotation, comma-separated; without the annotation, to everyone. Applying and deleting
need the realm role `agent-publisher`, which also sees every agent.

The chat exchanges the person's token for the `agent-registry` scope (standard token exchange). factory-api gets a
token of its own client `factory-api`, which holds `agent-publisher`, by client credentials, and renews it before it
expires.

The chat reads the ready deployments and calls each agent at the AG-UI address its deployment gives, with the agent's
token: the `la-fabrique.github.io/auth` annotation (`static` or `oidc`), the registry draws a `static` token, gives it
to the container and writes it to the vault at `agent-tokens/<agent>`.

```
chat ──person's token ─exchange─▶ Keycloak ──registry token (groups: human-resources)──▶ chat
chat ──GET /v0/deployments, Bearer──▶ agent registry ──▶ only the agents for human-resources or everyone
factory-api ──client credentials──▶ Keycloak ──token with agent-publisher──▶ factory-api
factory-api ──apply Agent + Deployment, Bearer──▶ agent registry
chat ──AG-UI, Bearer <agent's token from the vault>──▶ support-rh
```

## Consequences

- The registry is no longer open: each of its callers (factory-api, scripts, tests) gets a Keycloak token first.
- An agent can be offered to some groups only; the factory chooses them when it publishes.
- The registry does not know which person published an agent: the factory publishes in its own name.
- The LLM key registry's API still has no authentication ([P5](../README.md#open-points)).
- The address has no https outside development yet ([P9](../README.md#open-points)).
- The model shows the registry and the factory reaching Keycloak.
