---
name: Offer the tools of the team
status: todo
milestone: B5
priority: 15
adr: [2]
packages: [builder-assistant, factory-api]
---

# Offer the tools of the team

## Goal

Paul, agent creator of the HR team, describes the agent that answers employees about their leave. He does not know
what a key is: the assistant offers him the tools the IT prepared for his team that serve the need, such as "Leave
balances", telling him what each one does, and uses them only once he agrees. A tool kept for another team is never
offered: the assistant tells Paul his team does not have it, and proposes to request it.

## Out of scope

- Checking the tools of a definition, showing them and refusing a publication: epic "Use the tools of the team".
- Giving its access to the tool of a published agent: epic "Give their access to the tools of a published agent".
- Writing the request of a tool: epic "Request a missing tool".
- What only the agent needs and Paul knows, such as the name of a document: the assistant writes it in the agent
  as plain text; it is not a tool.

## Business rules

- The assistant offers the tools of the creator's team that serve the need
- The assistant never offers a tool of another team
- A tool is used only once Paul agrees
- The assistant never asks Paul for a key or an address
- The assistant proposes to request a tool the team does not have

## Open questions

- Does the assistant tell Julie that the tool exists for another team, or only that her team has no such tool?
