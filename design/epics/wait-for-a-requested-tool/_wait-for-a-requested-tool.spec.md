---
name: Wait for a requested tool
status: done
milestone: F6
priority: 9
adr: [3, 5, 9]
packages: [factory-api, factory-ui]
---

# Wait for a requested tool

## Goal

Paul, agent creator, has requested the payroll tool for the HR support agent. The factory keeps the agent, shows it
waiting for that tool, and does not let it become ready without the tool: an agent is never published missing a tool
it needs. If the tool is refused, Paul sees at a glance that his agent is blocked, since the tool will never come.

## Out of scope

- Writing the request: epic "Request a missing tool".
- Following, changing or requesting again a tool: epic "Follow the tool requests".
- Adding the validated tool to the definition: the assistant does it once Paul says the tool is ready, without
  asking again whether to use it (epic "Describe an agent").

## Business rules

- An agent that needs a requested tool is waiting for a tool
- An agent waiting for a tool cannot be declared ready
- A tool request puts a ready agent back to draft
- An agent whose requested tool is refused is blocked
- An agent stops waiting once the tools it needs are validated

## Decisions

- Waiting for a tool is a mark next to the agent's state (In progress or Draft), not a state of its own: the agent
  keeps its state, and it is never Ready while it waits.
- Blocked is a mark next to the waiting one: the agent keeps its state and its definition; nothing is deleted.
- A published agent can only be published again once ready, so waiting before ready is enough to stop publication.

## Open questions

- An agent already published that needs a new tool: does it stay published while its next version waits?
