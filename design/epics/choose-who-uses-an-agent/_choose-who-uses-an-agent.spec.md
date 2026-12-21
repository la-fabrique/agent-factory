---
name: Choose who uses an agent
status: done
milestone: F8
priority: 8
adr: [17]
packages: [factory-api, factory-builder-agent, iam-keycloak]
---

# Choose who uses an agent

## Goal

Paul, agent creator, publishes the HR support agent for the people it is meant for, not for the whole company. When
he describes it, he chooses who can use it among the company's groups the factory knows: none, one or several. The
assistant reuses this choice when he publishes it, and he can change it at any time: the change applies at the next
publication. The factory declares the agent for these groups; the agent registry offers it only to their members.

## Out of scope

- Defining the groups and who is in them: the company does it in its identity provider; the factory only lists the
  ones agents may be published for.
- Choosing the groups in the factory's interface: Paul chooses them with the assistant.
- Showing an agent's groups in the factory: upcoming epic.
- Offering the agent only to the members of its groups: the agent registry does it.
- Who may republish an agent: Paul is not identified by the assistant ("Publish an agent").

## Business rules

- Paul chooses among the groups the factory knows
- An agent published for groups is declared for them
- An agent published for no group is declared for everyone
- Republishing replaces the groups

## Decisions

- The groups an agent may be published for are a list in the factory's configuration; the assistant offers them to
  Paul before publishing.
- The agent's groups are declared with it in the agent registry, which offers it only to their members.
