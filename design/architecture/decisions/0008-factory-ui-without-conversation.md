---
status: superseded
date: 2026-12-09
elements: [factoryUi, keycloak, agentStates, agentWorkspaces, validatedMcpCatalog, toolRequests]
supersedes: null
superseded-by: "0025"
---
# 0008. Factory UI without conversation, signed in through Keycloak

## Context

Paul describes his agent in the company's chat ([ADR 1](0001-every-agent-is-a-docker-agent-agent-over-ag-ui.md)). He
still needs to see his agents and their state, the files the assistant wrote for each one, the tools they may use, to
declare an agent ready and to delete an agent he no longer needs. Anyone also follows the requested tools and says
where each one stands. The company signs people in with Keycloak and shares a React UI library, core-ui.

## Options considered

- **No factory UI, everything in the chat**: one place, but no overview of the agents and tools.
- **A factory UI that also hosts the conversation**: a second chat to build.
- **A factory UI without conversation, linking to the chat**: overview, declaration and deletion here, conversation
  there.

## Decision

The factory UI is a React single-page app on core-ui, served by nginx, which relays only the factory API's read
routes, the ready declaration, the deletion of an agent and the changes to a requested tool (description, state). Paul
signs in through Keycloak (authorization code with PKCE).

It lists the agents with their state, the validated MCP servers and the requested tools, changes a requested tool's
description and state, shows an agent's workspace read-only (its files and their content), declares an agent ready,
and deletes an agent once Paul confirms. Only the assistant writes a workspace. Each agent opens in the chat through
`<chat>/?agent=<name>`; "Describe a new agent" opens the assistant there. Without a chat address, the factory offers
neither link.

```
Paul ──▶ factory UI ──GET /api/agents, /api/mcp-servers──▶ factory-api
Paul ──▶ factory UI ──GET /api/agents/support-rh/files────▶ factory-api
Paul ──▶ factory UI ──change donnees-paie: refused─────────▶ factory-api
Paul ──▶ factory UI ──DELETE /api/agents/conges-paie───────▶ factory-api
Paul ──"Open"──▶ chat/?agent=support-rh
```

## Consequences

- The factory UI holds no conversation, calls no agent and changes no workspace file; it changes only the ready mark
  and the requested tools, and deletes an agent as a whole, never a single file.
- Its look follows the company's other apps through core-ui.
