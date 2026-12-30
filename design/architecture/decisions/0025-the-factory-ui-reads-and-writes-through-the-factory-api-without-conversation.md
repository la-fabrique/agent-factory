---
status: accepted
date: 2026-12-30
elements: [factoryUi, restApi, keycloak, agentStates, agentWorkspaces, validatedMcpCatalog, toolRequests, agentBackups]
supersedes: "0008"
superseded-by: null
---
# 0025. The factory UI reads and writes through the factory API, without conversation

## Context

[ADR 8](0008-factory-ui-without-conversation.md) has the factory UI relay only the factory API's read routes, the
ready declaration, the deletion of an agent and the changes to a requested tool, and says that only the assistant
writes a workspace.

Since then, two decisions gave the factory UI more to do, without a model:

- [ADR 23](0023-the-factory-backs-up-an-agent-to-a-configured-git-repository-through-a-git-host-port.md): Paul backs
  an agent up from its page, and a platform admin declares the git repositories on a page of their own;
- [ADR 24](0024-the-factory-loads-an-agent-itself-from-a-configured-git-repository-and-the-assistant-reads-none.md):
  Paul loads an agent from a declared repository, which writes a whole workspace.

## Options considered

1. **Keep the factory UI to reads and a few changes**, as in ADR 8; anything that writes goes through the assistant.
   + One writer of a workspace. − The files go through a model, which ADR 23 and ADR 24 ruled out.
2. **The factory UI relays what the factory API does itself for the signed-in person, reads and writes; the
   conversation stays in the chat.** + Byte for byte, no model; one place for what needs no conversation. − The
   workspace has two writers, and nginx relays more routes.

## Decision

Option 2. The factory UI is a React single-page app on core-ui, served by nginx. Paul signs in through Keycloak
(authorization code with PKCE). It holds no conversation and calls no agent.

- **Reads.** The agents with their state, an agent's workspace, its tools and its evaluation, the company tools, the
  requested tools, the declared git repositories.
- **Writes.** It declares an agent ready, deletes an agent once Paul confirms, changes a requested tool's description
  and state, loads an agent from a declared git repository, backs an agent up to one and, for a platform admin,
  declares or withdraws a repository.
- **Workspace.** The factory UI shows it and never changes one file of it: a loading writes a whole new agent or
  nothing. Describing and changing an agent stay with the assistant, file by file, through its tools.
- **Relay.** nginx relays only the routes of these reads and writes, each with the methods it needs; the assistant's
  tools stay out of the browser's reach. The factory API checks the person's token and role on each call.
- **Chat.** Each agent opens in the chat through `<chat>/?agent=<name>`; "Describe a new agent" opens the assistant
  there. Without a chat address, the factory offers neither link.

```
Paul ──▶ factory UI ──reads agents, files, tools───────────▶ factory-api
Paul ──▶ factory UI ──declares ready, deletes──────────────▶ factory-api
Paul ──▶ factory UI ──loads agents/support-rh──────────────▶ factory-api ──▶ git repository
Paul ──▶ factory UI ──backs up support-rh──────────────────▶ factory-api ──▶ git repository
platform admin ──▶ factory UI ──declares hr-agents─────────▶ factory-api
Paul ──"Open"──▶ chat/?agent=support-rh
```

## Consequences

- A new action that needs no conversation goes to the factory UI and the factory API; one that needs a conversation
  goes to the assistant.
- A workspace has two writers: the assistant, file by file, and the loading, as a whole.
- Each route nginx relays is one more the browser reaches: its methods and its body size are limited there.
- Its look follows the company's other apps through core-ui.
- The model shows the factory UI reading, declaring ready, deleting, loading and backing up agents through the REST
  API, and the platform admin declaring the git repositories with it.
