---
status: accepted
date: 2026-12-03
elements: [agentStates, agentWorkspaces, workspaceVolume, registryApi]
supersedes: null
superseded-by: null
---
# 0005. In progress, draft, ready, published

## Context

Only a human decides that an agent may be published, and what is published must be what the human saw. Paul follows
his agent in the factory from the first step the assistant writes, before any definition exists. The factory shows
each agent's state. Published agents are those the agent registry runs, whoever published them.

## Options considered

- **A state column in a database**: explicit, but one more store, and "published" would copy what the registry knows.
- **States read from where they live**: the workspace and its definition in the storage, the ready mark next to it,
  publication in the registry.

## Decision

- **In progress**: the agent's workspace exists, with no accepted definition yet.
- **Draft**: `<name>/<name>.yaml` exists, the last accepted definition.
- **Ready**: `.ready/<name>` holds the SHA-256 fingerprint of the definition a human declared ready. A new definition
  changes the fingerprint: the agent is a draft again, with no further write. The mark sits outside the agent's
  workspace, so the published agent never sees it.
- **Published**: the agent registry has a ready deployment of that agent.

The displayed state is the most advanced. Publication refuses an agent that is not ready, and a name the registry
already has for an agent the factory did not publish (`la-fabrique.github.io/published-by` annotation).

```
start_agent             ──▶ support-rh/                         In progress
submit_agent_definition ──▶ support-rh/support-rh.yaml          Draft
declare_agent_ready     ──▶ .ready/support-rh (fingerprint)     Ready
publish_agent           ──▶ agent registry deployment Ready      Published
```

## Consequences

- What runs is always the definition declared ready.
- An agent declared by someone else in the registry is never replaced by the factory.
- An abandoned agent stays in progress until it is deleted.
- Which writes put a ready agent back to draft, and the states between draft and ready (such as an evaluation),
  are not settled ([P13](../README.md#open-points)).
