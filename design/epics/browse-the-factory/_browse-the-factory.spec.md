---
name: Browse the factory
status: done
milestone: F3
priority: 3
adr: [3, 5, 10]
packages: [factory-ui, factory-api, agent-registry]
---

# Browse the factory

## Goal

Paul, agent creator, opens the factory to see what exists on the platform: the MCP servers that
his agents can use, and all the agents, in progress or published. From there, he goes to the chat, where he
describes a new agent with the assistant or chats with a published agent. The home page explains
this journey to him.

## Out of scope

- Creating, changing or publishing an agent: in the chat, with the assistant ("Describe an agent", "Publish an agent").
- Declaring an agent ready: epic "Prepare an agent".
- An agent's environments (development, production…): later.
- Adding or removing an MCP server from the registry.

## Business rules

- The factory leads to the company's chat
- The factory leads to the assistant to describe a new agent
- The factory lists the validated MCP servers
- The factory lists all the agents, with their state
- A published agent opens in the chat

## Open questions

- Click on a draft or ready agent: open the chat with the assistant to resume the conversation
  where it was created? The factory does not keep conversations today.
- Who sees the factory: any signed-in person, or only agent creators?
