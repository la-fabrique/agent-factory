---
status: superseded
date: 2026-12-10
elements: [agentChat, registryApi, vault, aguiAgent]
supersedes: null
superseded-by: "0024"
---
# 0008. The chat reaches each agent directly, with the agent's token

## Context

The chat is the company's, not the factory's: it offers every agent of the registry, published by the factory or
not. Each agent must refuse callers that are not the chat. The company keeps its secrets in an OpenBao vault.

## Options considered

- **A gateway in front of the agents**: one entry point, but one more component on every message.
- **The chat reads each agent's address in the registry and calls it directly**: no relay; the registry is the only
  list.
- **One token shared by every agent**: simple, but whoever holds it reaches them all.
- **One token per agent, in the vault**: a leaked token opens one agent.

## Decision

The chat reads the ready deployments in the agent registry and calls each agent at the AG-UI address its deployment
gives. An agent declares how the chat authenticates to it with the `ai-build.dev/auth` annotation (`static` or
`oidc`, with `ai-build.dev/audience`); the registry refuses any other value.

For a `static` agent the registry deploys, the registry draws a token, gives it to the container and writes it to the
vault at `agent-tokens/<agent>`; it deletes it when the agent is removed. The chat reads it there.

```
chat ──GET /v0/deployments──▶ agent registry ──▶ support-rh, AG-UI at http://support-rh:8084/ag-ui
chat ──read agent-tokens/support-rh──▶ vault
chat ──AG-UI, Bearer <token>──▶ support-rh
```

## Consequences

- Adding an agent to the chat is declaring it in the registry, nothing else.
- The registry's management API has no authentication of its own ([P5](../README.md#open-points)).
- The address has no https outside development yet ([P9](../README.md#open-points)).
