---
status: accepted
date: 2026-12-03
elements: [assistant, producedAgent, aguiAgent, agentChat]
supersedes: null
superseded-by: null
---
# 0001. Every agent is a Docker Agent agent, reached over AG-UI from the company's chat

## Context

Paul describes the agent he wants by chatting, then tries it. The company already has a chat where people talk with
its agents over AG-UI, and the platform must stay open source and replaceable. Docker Agent runs an agent from a YAML
definition, serves it over AG-UI (`docker agent serve ag-ui`), and ships a builder that writes such definitions
(`pkg/creator`).

## Options considered

- **A conversation page in the factory, talking to an LLM directly**: full control of the UX, but a second chat to
  build, and the builder would not be an agent like the others.
- **The builder as a Docker Agent agent, reached from the company's chat**: one chat for every agent, and the builder
  reuses Docker Agent's own builder prompt; the factory has no conversation to carry.
- **Another agent framework** (LangGraph, ADK): richer orchestration, but agents become code, not a definition the
  factory can check.

## Decision

Every agent, the builder included, is a Docker Agent agent served over AG-UI. People reach each one from the
company's chat, which the factory does not build.

The builder ("assistant") reuses the instructions of Docker Agent's `pkg/creator` (Apache 2.0, source cited); each
factory-specific passage is marked, so the prompt can be resynced on a Docker Agent upgrade. A produced agent runs its
definition with the same Docker Agent version.

```
Paul ──▶ company chat ──AG-UI──▶ assistant            "an agent that answers about leave"
Paul ──▶ company chat ──AG-UI──▶ support-rh            once published
```

## Consequences

- One runtime and one protocol for every agent: the chat needs nothing per agent.
- The factory never relays a conversation: it checks, keeps and publishes definitions.
- The copied prompt drifts from the upstream one between two upgrades ([R3](../README.md#accepted-risks)).
