---
name: Publish an agent
status: done
milestone: F2
priority: 2
adr: [3, 5, 6, 7, 17, 27]
packages: [factory-api, factory-builder-agent, factory-ui, dev-llm-proxy]
---

# Publish an agent

## Goal

Paul, agent creator, has obtained the definition of his HR support agent. He asks the assistant to
publish it, in the same conversation: the assistant starts the agent on the platform and declares it to the
agent registry. The agent is then offered in the chat, where any signed-in person writes to it.

## Out of scope

- "Publish" button in the interface: the assistant stays the interface, Paul asks it.
- Kept versions of an agent and going back to a previous version: republishing replaces.
- Withdrawing or suspending a published agent: upcoming epic.
- Rights on a published agent (who can republish it): Paul is not identified by the assistant.
- What the published agent replies and what it can read: the agent-deployer repository, which runs it.

## Business rules

- Only an accepted definition can be published
- The published agent is offered in the chat
- Republishing replaces the published agent
- A platform agent that the factory did not publish is never replaced
- A publication that fails leaves nothing behind
- The factory names to the deployer the programs every agent may count on

## Decisions

- Publish = declare the agent and its deployment to the agent registry, which runs it in a hardened container
  (`docker agent serve ag-ui`, files of its published version, read-only). A deployment that does not become ready
  is removed.
- The agent's name is the one of its accepted definition (`support-rh`): it is also its name in the agent
  registry, hence the name shown in the chat.
- The assistant's autonomous mode: it publishes when Paul asks, without any other confirmation.
