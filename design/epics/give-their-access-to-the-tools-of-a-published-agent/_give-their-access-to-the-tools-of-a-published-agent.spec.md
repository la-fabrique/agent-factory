---
name: Give their access to the tools of a published agent
status: todo
milestone: D2
priority: 14
adr: [6]
packages: [agent-deployer, factory-api]
---

# Give their access to the tools of a published agent

## Goal

Paul publishes the leave agent, which uses the tool "Leave balances". The published agent must reach the payroll
software with the key the IT entered for that tool, a key neither Paul nor the factory ever handles. The factory names
the tools of the agent; where the agents run gives each one its access, and nothing more than the agent's own tools
need.

## Out of scope

- Which tools an agent may use, showing them, and refusing a publication: epic "Use the tools of the team".
- Keeping a key out of the published agent itself: the agent holds the access of its tools, so someone who talks
  with it may get them. An accepted risk for now; a later milestone.
- Several environments (staging, production).
- Withdrawing a tool: the IT does it outside the factory.
- Simulating a tool during an evaluation, so that a tool that writes changes nothing in the company: later. Until
  then, an evaluation reaches the real tools.
- Acting with the identity of the person who talks with the agent instead of a company key (vision: the identity
  of published agents is out of scope).

## Business rules

- The published agent reaches each of its tools with the access the IT entered
- The published agent receives only the access of its own tools
- The factory never handles the access of a tool
- A new access reaches the agent at its next publication at the latest
- An agent under evaluation reaches its tools with the access the IT entered
- A published agent is deactivated when the IT withdraws one of its tools

## Open questions

- After its deactivation, does the agent go back to draft, so that Paul builds it again without the tool?
