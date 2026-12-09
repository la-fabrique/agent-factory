---
name: Follow the tool requests
status: done
milestone: F6
priority: 8
adr: [3, 10]
packages: [factory-ui, factory-api]
---

# Follow the tool requests

## Goal

Paul, agent creator, and whoever builds tools see in the factory the tools agents are waiting for, next to the
validated MCP servers. Anyone can make a request's description more precise and say where it stands, so the person
building the tool knows what is expected and Paul knows when his agent can move on.

## Out of scope

- Writing the request with the assistant: epic "Request a missing tool".
- The agents waiting for a tool: epic "Wait for a requested tool".
- Building the tool and plugging it to its real MCP endpoint: work done outside the platform.
- Rights on a request: no one is identified; anyone can change any request.
- Validating the tool: the company does it in its own lists (vision).

## Business rules

- The factory lists the requested tools, with their state and the agents that need them
- Anyone changes the description of a requested tool
- Anyone marks a requested tool as being built or refused
- Anyone requests a refused tool again
- A requested tool becomes validated only when the company validates it

## Decisions

- States of a requested tool: Requested, Being built, Validated, Refused. "Being built", not "In progress", which
  is already an agent state.
- A requested tool is a tool not yet validated in the company's list, under the name it will keep once validated.
  The company validates it there, by giving its real endpoint; the factory never does.
