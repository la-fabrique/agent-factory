---
name: Evaluate an agent
status: todo
milestone: F7
priority: 11
adr: [2, 5, 10, 14]
packages: [factory-api, factory-ui]
---

# Evaluate an agent

## Goal

Paul, agent creator, wants to know that the HR support agent answers well before his colleagues use it. The factory
keeps his examples with the agent, runs each one on its last definition and shows him, example by example, whether the
answer says what he expects, and why not. Evaluating is optional, but an agent is never declared ready while one of
its examples fails on its last definition.

## Out of scope

- Writing the examples with Paul and fixing the agent when one fails: epic "Check an agent on examples".
- Comparing a new version of a published agent with the previous one: a later epic ("evolve" in the vision).
- Evaluating what a published agent answers to the people who use it: control of published agents (vision).
- Paul writing or changing an example in the factory: only the assistant writes, as for the workspace.
- Running an evaluation from the factory: Paul asks the assistant, for now.
- Stand-ins for the tools that change data during an evaluation: a later version.

## Business rules

- The factory runs every example on the agent's last definition
- Each example passes or fails, with why it fails
- A new definition or a changed example makes the evaluation out of date
- An agent whose examples fail on its last definition cannot be declared ready

## Decisions

- Evaluating is optional: an agent with no example can be declared ready.
- Only the assistant runs an evaluation; Paul asks it in the chat. The factory shows the results.
- During an evaluation the agent uses its real tools, including those that change data.
- The evaluation is a mark next to the agent's state, like waiting for a tool, not a state of its own: evaluating
  is optional.

## Open questions

- An evaluation that failed, made out of date by a new definition: does it still keep the agent from being ready
  until it is evaluated again, or can Paul declare it ready without evaluating it again?
