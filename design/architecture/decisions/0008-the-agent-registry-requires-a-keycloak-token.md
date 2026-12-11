---
status: accepted
date: 2026-12-10
elements: [registryApi, agentChat, keycloak, factoryApi, deployerApi, vault, aguiAgent]
supersedes: null
superseded-by: null
---
# 0008. The agent registry requires a Keycloak token and offers each agent to its groups

## Context

The chat is the company's, not the factory's: it offers every agent of the registry, published by the factory or
not. Each agent must refuse callers that are not the chat. The company keeps its secrets in an OpenBao vault.

Agent Chat 0.1.0-rc.4 calls the registry with a Keycloak token of the person, and offers an agent only to the members
of the groups in its `la-fabrique.github.io/groups` annotation. On an open registry, anyone on the network could
see, declare or delete an agent.

## Options considered

To reach the agents:

- **A gateway in front of the agents**: one entry point, but one more component on every message.
- **The chat reads each agent's address in the registry and calls it directly**: no relay; the registry is the only
  list.
- **One token shared by every agent**: simple, but whoever holds it reaches them all.
- **One token per agent, in the vault**: a leaked token opens one agent.

To protect the registry:

- **Keep the registry open, filter in the chat**: no change in the registry, but any caller sees, declares and
  deletes every agent.
- **The registry checks a Keycloak token on every call and filters by group**: one rule, wherever the call comes
  from; the factory, the deployer and every script need a token.
- **For the factory: the person's token, passed through the assistant**: the registry would know who publishes, but
  the assistant's MCP calls carry no person's token.
- **For the factory and the deployer: a Keycloak client of their own with the publisher role**: works for every
  call; the registry does not know which person published.

## Decision

The registry checks a Keycloak token on every call (issuer `AGENT_REGISTRY_OIDC_ISSUER`, audience
`agent-registry`). It lists an `Agent` or a `Deployment` only to the members of the groups of its
`la-fabrique.github.io/groups` annotation, comma-separated; without the annotation, to everyone. Applying and deleting
need the realm role `agent-publisher`, which also sees every agent.

The chat exchanges the person's token for the `agent-registry` scope (standard token exchange). The agent deployer
and factory-api each get a token of their own client, which holds `agent-publisher`, by client credentials, and renew
it before it expires: the deployer declares and withdraws the agents, the factory reads the registry and writes the
requested company tools.

The chat reads the ready deployments and calls each agent directly, at the AG-UI address its deployment gives, with
the agent's token. An agent declares how the chat authenticates to it with the `la-fabrique.github.io/auth`
annotation (`static` or `oidc`). For a `static` agent, the deployer draws a token, gives it to the agent and writes it
to the vault at `agent-tokens/<agent>`; it deletes it when the agent is removed. The chat reads it there.

```
chat ──person's token ─exchange─▶ Keycloak ──registry token (groups: human-resources)──▶ chat
chat ──GET /v0/deployments, Bearer──▶ agent registry ──▶ only the agents for human-resources or everyone
agent deployer ──client credentials──▶ Keycloak ──token with agent-publisher──▶ agent deployer
agent deployer ──apply Agent + Deployment, Bearer──▶ agent registry
agent deployer ──write agent-tokens/support-rh──▶ vault ◀──read── chat
chat ──AG-UI, Bearer <agent's token from the vault>──▶ support-rh
```

## Consequences

- Each caller of the registry (factory-api, the deployer, scripts, tests) gets a Keycloak token first.
- Adding an agent to the chat is declaring it in the registry, nothing else.
- An agent can be offered to some groups only; Paul chooses them when he publishes
  ([ADR 20](0020-publication-groups-listed-in-the-factory-configuration.md)).
- The registry does not know which person published an agent: the deployer declares it in its own name.
- The LLM key registry's API has no authentication ([P5](../README.md#open-points)).
- The address has no https outside development yet ([P9](../README.md#open-points)).
- The model shows the registry, the factory and the deployer reaching Keycloak.
