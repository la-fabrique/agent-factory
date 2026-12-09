---
name: Describe an agent
status: done
milestone: B1
priority: 1
adr: [1, 2, 3, 7, 9]
packages: [factory-api, builder-assistant, agent-registry]
---

# Describe an agent

## Goal

Paul, agent creator, wants an HR support agent that answers employees about leave, without writing
YAML. He describes it in the company's chat, talking with the assistant, which asks him questions and offers him
tools. At the end, the assistant offers a definition, which the factory checks (epic "Prepare an agent").

## Out of scope

- Testing the produced agent ("Test" button, hardened container): next milestone.
- Changing, versioning or deleting an agent already described.
- Identifying Paul or separating the agents of several creators.
- Checking the definition (validated MCP servers, accepted by Docker Agent): the factory, epic "Prepare an agent".

## Business rules

- The assistant asks questions as long as the need is incomplete
- The assistant only offers validated MCP servers

## Decisions

- Where Paul describes the agent: in the company's chat, with the assistant, opened from "Describe a
  new agent" in the factory. The factory no longer has a conversation page.
- What Paul sees at the end: the full definition (the YAML, prompt included), in the assistant's
  reply, which says it is saved and under which name (P3).
- Validated MCP servers: the `MCPServer` resources the company declares in the agent registry, read on
  each call (`GET /v0/mcpservers`, latest tag). Only remote `streamable-http` servers count. The assistant
  has their name, URL, and title and description when given. In development, `scripts/agent-runtime.sh apply`
  declares `rh-documents` and `calendrier-equipe`.
