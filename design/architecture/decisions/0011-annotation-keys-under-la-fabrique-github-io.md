---
status: accepted
date: 2026-12-07
elements: [agentPublication, registryApi, agentChat, aguiAgent]
supersedes: null
superseded-by: null
---
# 0011. Annotation keys under `la-fabrique.github.io`

## Context

The factory and Agent Chat mark agents in the agent registry with annotations: `published-by` (the factory published
the agent, [ADR 5](0005-in-progress-draft-ready-published.md)), `auth` and `audience` (how the chat authenticates to the agent,
[ADR 8](0008-the-agent-registry-requires-a-keycloak-token.md)). Their prefix was `ai-build.dev`, a domain neither project
holds. A prefix is a domain its owner controls, so that no one else's annotations collide with it.

## Options considered

1. **One prefix per project** (`agent-factory.la-fabrique.github.io`, `agent-chat.la-fabrique.github.io`). + Each key
   names its owner. − Long; a company declaring an agent writes two prefixes.
2. **One prefix for both, `la-fabrique.github.io`.** + Short; held by the GitHub organisation of both projects.
   − Does not say which project reads a key.

## Decision

Option 2. The keys are `la-fabrique.github.io/published-by`, `la-fabrique.github.io/auth` and
`la-fabrique.github.io/audience`; ADRs 5 and 8 keep their decisions with these names.

## Consequences

- Agent Chat and the factory change together: the chat reads `auth` and `audience`, the registry checks them.
- An agent declared with the `ai-build.dev` prefix is seen as unauthenticated and not published by the factory; it
  must be declared again.
