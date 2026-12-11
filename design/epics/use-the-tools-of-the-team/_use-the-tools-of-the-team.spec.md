---
name: Use the tools of the team
status: in progress
milestone: F9
priority: 13
adr: [4, 6, 10]
packages: [factory-api, factory-ui, agent-registry]
---

# Use the tools of the team

## Goal

Paul, agent creator of the HR team, builds the agent that answers employees about their leave; it needs the leave
balances kept in the payroll software. He is not technical: the company's IT prepares each tool, with the access it
needs and the teams that may build with it. The factory only lets a definition use the tools of its creator's team,
and handles them by their name, never by a key.

## Out of scope

- Preparing, changing or withdrawing a tool, and entering its access: the IT does it outside the factory.
- Giving its access to the tool of a published agent: epic "Give their access to the tools of a published agent".
- Offering the tools to Paul while he describes his agent: epic "Offer the tools of the team".
- Requesting a tool the team does not have: epics "Request a missing tool" and "Follow the tool requests".
- Who belongs to which team: the company keeps it in its own lists (vision).
- Who uses the published agent: epic "Choose who uses an agent". The teams of a tool say who may build with it, not
  who may talk with the agent.
- What an agent does without any access, such as reading its own files or computing: open to every agent.

## Business rules

- The factory shows a creator the tools of his team only
- The factory never shows the access of a tool
- The factory shows which agents use a tool
- A definition that uses a tool of another team is refused
- A definition that uses a tool the IT has not prepared is refused
- A definition never holds a key
- The factory shows the tools an agent uses
- A tool the creator's team no longer has blocks the publication
- A tool whose access the IT has not entered blocks the publication

## Open questions

- Paul leaves the HR team after his agent is published: does the agent keep its tools?
- How does the factory know which creator the assistant acts for, to keep the assistant to the tools of his team?
  To work on later, from the OAuth capabilities of the latest MCP version. Until then, the assistant offers and
  accepts every tool the IT prepared, whatever the team.
