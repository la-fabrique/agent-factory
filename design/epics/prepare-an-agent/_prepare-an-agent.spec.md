---
name: Prepare an agent
status: done
milestone: F1
priority: 4
adr: [2, 3, 4, 5]
packages: [factory-api, factory-builder-agent, factory-ui]
---

# Prepare an agent

## Goal

Paul, agent creator, works on his HR support agent over several exchanges with the assistant. The
factory checks each definition the assistant finishes and keeps the valid one as a draft. When he finds it good, Paul declares the agent ready, in the
chat or in the factory: a human, not the assistant, decides that an agent can be published.

## Out of scope

- Keeping a definition refused by Docker Agent: Paul sees why, nothing is saved.
- Draft history: the last one replaces the previous one.
- Rights on an agent (who can declare it ready): Paul is not identified by the assistant.
- Updating a published agent: its new draft does not appear in the factory, which shows it
  "Published"; seeing it, declaring it ready and republishing it belong to another epic.

## Business rules

- A definition that uses an MCP server that is not validated is refused
- Only a definition accepted by Docker Agent is presented as valid
- Each valid definition is saved as a draft
- A new draft replaces the ready agent
- Paul declares the agent ready, in the chat or in the factory
- Only a ready agent can be published
