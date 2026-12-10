---
name: Choose who uses an agent
status: done
milestone: F8
priority: 8
adr: [6]
packages: [factory-api, builder-assistant, agent-registry, iam-keycloak]
---

# Choose who uses an agent

## Goal

Paul, agent creator, publishes the HR support agent for the people it is meant for, not for the whole company. When
he publishes it, he chooses who can use it among the company's groups the factory knows: none, one or several. The
chat then offers the agent only to the members of these groups.

## Out of scope

- Defining the groups and who is in them: the company does it in its identity provider; the factory only lists the
  ones agents may be published for.
- Choosing the groups in the factory's interface: Paul chooses them with the assistant, as he publishes.
- Showing an agent's groups in the factory: upcoming epic.
- Who may republish an agent: Paul is not identified by the assistant ("Publish an agent").

## Business rules

- Paul chooses among the groups the factory knows
- An agent published for groups is offered only to their members
- An agent published for no group is offered to everyone
- Republishing replaces the groups

## Decisions

- The groups an agent may be published for are a list in the factory's configuration; the assistant offers them to
  Paul before publishing.
- The agent's groups are declared with it in the agent registry, which offers it only to their members.
