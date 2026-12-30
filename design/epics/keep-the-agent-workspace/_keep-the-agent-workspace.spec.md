---
name: Keep the agent workspace
status: in progress
milestone: F4
priority: 5
adr: [2, 5, 8, 26]
packages: [factory-api, factory-ui]
---

# Keep the agent workspace

## Goal

Paul, agent creator, builds his HR support agent with the assistant over several steps. The factory keeps everything
the assistant writes for this agent in one workspace, from the first step, before any definition. Paul follows it in
the factory and reads each file, so he can check what the assistant understood before it goes further.

## Out of scope

- Paul changing a file in the factory: only the assistant writes; a later epic if needed.
- How the assistant names the agent and which files it writes at each step: a Builder epic.
- Deleting an agent, abandoned or not: epic "Delete an agent" (F5).
- Data a published agent produces for each task or person: later.
- Workspace history and comparing versions: later.
- Storing workspaces elsewhere than on the factory's disk: later, behind the same factory rules.

## Business rules

- An agent exists from the moment the assistant starts it, in the state "In progress"
- The agent's name is made readable and unique by the factory
- The assistant writes any file of the workspace, except the definition
- The definition enters the workspace only once it is checked
- Paul reads the workspace in the factory, without changing it
- Paul sees the need first, apart from what is published with the agent
- A file that starts with "#!" is a program for whoever runs the agent

## Open questions

- Does a file written after the agent is ready put it back to draft, or only a new definition? Depends on the
  states to come between draft and ready, such as an evaluation ([P13](../../architecture/README.md#open-points)).
- Size limits: of a file, of a workspace.
